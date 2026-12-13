"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { planUndo } from "@/lib/admin/activity-log";
import { loadListingsNow } from "@/lib/admin/activity-log-loader";
import { requireVentureAdmin } from "@/lib/auth/admin";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

const TABLES = { place: "places", event: "events" } as const;

function field(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function backTo(returnTo: string, notice: string): string {
  const base =
    returnTo.startsWith("/admin/activity") && !returnTo.startsWith("//")
      ? returnTo
      : "/admin/activity";
  const url = new URL(base, "http://admin.local");
  url.searchParams.set("notice", notice);
  return `${url.pathname}${url.search}`;
}

// Puts back the fields one log entry changed, if nothing has changed since.
// The undo is itself logged, so it can be undone too.
export async function undoActivityEntry(formData: FormData) {
  const admin = await requireVentureAdmin();
  const returnTo = field(formData, "returnTo");
  const entryId = Number(field(formData, "entryId"));

  if (!Number.isSafeInteger(entryId) || entryId <= 0) {
    redirect(backTo(returnTo, "That change could not be found."));
  }

  const supabase = getSupabaseAdminClient();
  const entry = await supabase
    .from("audit_log")
    .select("id, action, entity_type, entity_id, previous_value, new_value")
    .eq("id", entryId)
    .maybeSingle();

  if (entry.error || !entry.data) {
    redirect(backTo(returnTo, "That change could not be found."));
  }

  const rawType = String(entry.data.entity_type);
  const entityId = String(entry.data.entity_id);

  if (rawType !== "place" && rawType !== "event") {
    redirect(backTo(returnTo, "Only place and event changes can be undone."));
  }

  const entityType: keyof typeof TABLES = rawType;

  // Read the listing fresh, so the check uses what is saved right now.
  const listings = await loadListingsNow(
    entityType === "place" ? [entityId] : [],
    entityType === "event" ? [entityId] : []
  );
  const listing = listings.get(`${entityType}:${entityId}`) ?? null;
  const plan = planUndo(
    {
      action: entry.data.action,
      entityType,
      previousValue: entry.data.previous_value,
      newValue: entry.data.new_value
    },
    listing?.now ?? null
  );

  if (!plan.ok) {
    redirect(backTo(returnTo, plan.reason));
  }

  const table = TABLES[entityType];
  const now = new Date().toISOString();
  const update: Record<string, unknown> = { ...plan.update, updated_at: now };

  if (plan.update.status === "published") {
    const row = await supabase.from(table).select("published_at").eq("id", entityId).maybeSingle();
    if (!row.error && row.data && !row.data.published_at) {
      update.published_at = now;
    }
  }

  // Only update while the fields still hold what the check saw.
  let query = supabase.from(table).update(update).eq("id", entityId);
  // Opening hours (an object) were checked just above instead.
  for (const [key, value] of Object.entries(plan.before)) {
    if (value === null) query = query.is(key, null);
    else if (typeof value === "string") query = query.eq(key, value);
  }
  const result = await query.select("id");

  if (result.error) {
    redirect(backTo(returnTo, `Could not undo: ${result.error.message}`));
  }

  if (!result.data || result.data.length === 0) {
    redirect(backTo(returnTo, "The listing changed just now, so nothing was undone."));
  }

  const audit = await supabase.from("audit_log").insert({
    actor_id: admin.id,
    entity_type: entityType,
    entity_id: entityId,
    action: "admin_listing_undo",
    previous_value: plan.before,
    new_value: { ...plan.update, undoneEntryId: entryId },
    source: "admin-activity"
  });

  if (audit.error) {
    console.error("Undo audit log failed", { entityType, entityId, message: audit.error.message });
  }

  revalidatePath("/", "layout");
  redirect(backTo(returnTo, `Undone: ${listing?.name ?? "listing"}.`));
}
