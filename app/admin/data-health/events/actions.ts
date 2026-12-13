"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { isEventOver } from "@/lib/admin/event-tidy";
import { TIDY_EVENT_COLUMNS, toTidyEvent } from "@/lib/admin/event-tidy-loader";
import { requireVentureAdmin } from "@/lib/auth/admin";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

const ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_IDS = 500;

// Marks finished events that are still "published" as "expired". Each id
// is rechecked here; anything no longer published or not over is skipped.
// Logged per event, so the Activity log can undo it.
export async function markEventsFinished(formData: FormData) {
  const admin = await requireVentureAdmin();
  const ids = formData
    .getAll("id")
    .map((value) => (typeof value === "string" ? value.trim() : ""))
    .filter((value) => ID_PATTERN.test(value))
    .slice(0, MAX_IDS);

  const supabase = getSupabaseAdminClient();
  const now = new Date();
  let changed = 0;

  if (ids.length > 0) {
    const result = await supabase.from("events").select(TIDY_EVENT_COLUMNS).in("id", ids);

    if (result.error) {
      redirect(`/admin/data-health/events?notice=${encodeURIComponent(`Could not load events: ${result.error.message}`)}`);
    }

    for (const row of result.data ?? []) {
      const event = toTidyEvent(row as unknown as Parameters<typeof toTidyEvent>[0]);
      if (event.status !== "published" || !isEventOver(event, now)) continue;

      const update = await supabase
        .from("events")
        .update({ status: "expired", updated_at: now.toISOString() })
        .eq("id", event.id)
        .eq("status", "published")
        .select("id");

      if (update.error || !update.data?.length) continue;
      changed += 1;

      const audit = await supabase.from("audit_log").insert({
        actor_id: admin.id,
        entity_type: "event",
        entity_id: event.id,
        action: "admin_listing_expire",
        previous_value: { status: "published" },
        new_value: { status: "expired" },
        source: "admin-events-tidy"
      });

      if (audit.error) {
        console.error("Events tidy-up audit log failed", { id: event.id, message: audit.error.message });
      }
    }
  }

  revalidatePath("/", "layout");
  const notice =
    changed === 0
      ? "Nothing to change: those events were already updated."
      : `${changed} finished event${changed === 1 ? "" : "s"} marked as finished.`;
  redirect(`/admin/data-health/events?notice=${encodeURIComponent(notice)}`);
}
