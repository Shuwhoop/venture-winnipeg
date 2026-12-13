"use server";

import { randomUUID } from "node:crypto";

import { revalidatePath } from "next/cache";

import {
  isEmptyHours,
  planHoursUpload,
  readHoursSheet,
  type HoursPlan
} from "@/lib/admin/hours-upload";
import { requireVentureAdmin } from "@/lib/auth/admin";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export type HoursPreview =
  | {
      ok: true;
      apply: { id: string; name: string; summary: string }[];
      blank: number;
      warnings: string[];
    }
  | { ok: false; error: string };

export type HoursApplyResult = {
  ok: boolean;
  message: string;
  results: { name: string; outcome: string }[];
};

async function buildPlan(csvText: unknown): Promise<HoursPlan | { error: string }> {
  if (typeof csvText !== "string" || !csvText.trim()) {
    return { error: "Choose the hours sheet (a .csv file) first." };
  }

  const sheet = readHoursSheet(csvText);
  if (!sheet.ok) return { error: sheet.error };

  const supabase = getSupabaseAdminClient();
  const ids = Array.from(new Set(sheet.rows.map((row) => row.id)));
  const saved = new Map<string, { name: string; weeklyHours: unknown }>();

  for (let index = 0; index < ids.length; index += 200) {
    const result = await supabase
      .from("places")
      .select("id, name, weekly_hours")
      .in("id", ids.slice(index, index + 200));

    if (result.error) {
      return { error: `Could not read places: ${result.error.message}` };
    }

    for (const row of result.data ?? []) {
      saved.set(row.id, { name: row.name, weeklyHours: row.weekly_hours });
    }
  }

  return planHoursUpload(sheet, saved);
}

// Step 1: shows what would change. Saves nothing.
export async function previewHoursUpload(csvText: string): Promise<HoursPreview> {
  await requireVentureAdmin();
  const plan = await buildPlan(csvText);

  if ("error" in plan) return { ok: false, error: plan.error };

  return {
    ok: true,
    apply: plan.apply.map(({ id, name, summary }) => ({ id, name, summary })),
    blank: plan.blank,
    warnings: plan.warnings
  };
}

// Step 2: re-reads the sheet and the database, then fills only the places
// the admin saw in the preview that still have no hours. Each place is
// logged, so the Activity log can undo it.
export async function applyHoursUpload(
  csvText: string,
  confirmedIds: string[]
): Promise<HoursApplyResult> {
  const admin = await requireVentureAdmin();
  const plan = await buildPlan(csvText);

  if ("error" in plan) return { ok: false, message: plan.error, results: [] };

  const confirmed = new Set(Array.isArray(confirmedIds) ? confirmedIds : []);
  const supabase = getSupabaseAdminClient();
  const batchId = randomUUID();
  const results: HoursApplyResult["results"] = [];
  let done = 0;

  for (const item of plan.apply) {
    if (!confirmed.has(item.id)) continue;

    // Re-read right before writing, so an edit made since the preview wins.
    const current = await supabase
      .from("places")
      .select("weekly_hours")
      .eq("id", item.id)
      .maybeSingle();

    if (current.error || !current.data) {
      results.push({ name: item.name, outcome: "failed: could not read it" });
      continue;
    }

    if (!isEmptyHours(current.data.weekly_hours)) {
      results.push({ name: item.name, outcome: "skipped: hours were added since" });
      continue;
    }

    const update = await supabase
      .from("places")
      .update({ weekly_hours: item.hours, updated_at: new Date().toISOString() })
      .eq("id", item.id);

    if (update.error) {
      results.push({ name: item.name, outcome: `failed: ${update.error.message}` });
      continue;
    }

    done += 1;
    results.push({ name: item.name, outcome: "done" });

    const audit = await supabase.from("audit_log").insert({
      actor_id: admin.id,
      entity_type: "place",
      entity_id: item.id,
      action: "admin_listing_hours_load",
      previous_value: { weekly_hours: {} },
      new_value: { weekly_hours: item.hours, batchId },
      source: "admin-hours-upload"
    });

    if (audit.error) {
      console.error("Hours upload audit log failed", { id: item.id, message: audit.error.message });
    }
  }

  if (done > 0) revalidatePath("/", "layout");

  const attempted = results.length;
  return {
    ok: done === attempted,
    message:
      attempted === 0
        ? "Nothing to apply. Preview the sheet again."
        : `${done} of ${attempted} places got their hours.`,
    results
  };
}
