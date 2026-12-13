import type { ActivityFilter } from "@/lib/admin/activity-log";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export type ActivityEntry = {
  id: number;
  createdAt: string;
  action: string;
  entityType: string;
  entityId: string;
  source: string | null;
  previousValue: unknown;
  newValue: unknown;
  // Filled for places and events that still exist.
  listingName: string | null;
  listingStatus: string | null;
};

type AuditRow = {
  id: number;
  created_at: string;
  action: string;
  entity_type: string;
  entity_id: string;
  source: string | null;
  previous_value: unknown;
  new_value: unknown;
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const ACTIVITY_PAGE_SIZE = 100;

export async function getAdminActivity({
  filter,
  listing
}: {
  filter: ActivityFilter;
  // "place:<id>" or "event:<id>": one listing's history.
  listing?: string | null;
}): Promise<ActivityEntry[]> {
  const supabase = getSupabaseAdminClient();
  let query = supabase
    .from("audit_log")
    .select(
      "id, created_at, action, entity_type, entity_id, source, previous_value, new_value"
    )
    .order("created_at", { ascending: false })
    .limit(ACTIVITY_PAGE_SIZE);

  const [listingType, listingId] = (listing ?? "").split(":");

  if ((listingType === "place" || listingType === "event") && UUID_PATTERN.test(listingId ?? "")) {
    query = query.eq("entity_type", listingType).eq("entity_id", listingId);
  } else if (filter === "place" || filter === "event") {
    query = query.eq("entity_type", filter);
  } else if (filter === "import") {
    query = query.like("action", "inventory_import%");
  }

  const result = await query;

  if (result.error) {
    throw new Error(`Could not load the activity log: ${result.error.message}`);
  }

  const rows = (result.data ?? []) as AuditRow[];
  const idsFor = (type: string) =>
    Array.from(new Set(rows.filter((row) => row.entity_type === type).map((row) => row.entity_id)));

  const placeIds = idsFor("place");
  const eventIds = idsFor("event");

  const [places, events] = await Promise.all([
    placeIds.length
      ? supabase.from("places").select("id, name, status").in("id", placeIds)
      : Promise.resolve({ data: [], error: null }),
    eventIds.length
      ? supabase.from("events").select("id, title, status").in("id", eventIds)
      : Promise.resolve({ data: [], error: null })
  ]);

  // Names are a nicety: if the lookup fails, the log still shows.
  if (places.error) console.error("Activity log place names failed", places.error.message);
  if (events.error) console.error("Activity log event names failed", events.error.message);

  const names = new Map<string, { name: string; status: string }>();

  for (const place of (places.data ?? []) as { id: string; name: string; status: string }[]) {
    names.set(`place:${place.id}`, { name: place.name, status: place.status });
  }

  for (const event of (events.data ?? []) as { id: string; title: string; status: string }[]) {
    names.set(`event:${event.id}`, { name: event.title, status: event.status });
  }

  return rows.map((row) => {
    const found = names.get(`${row.entity_type}:${row.entity_id}`);

    return {
      id: row.id,
      createdAt: row.created_at,
      action: row.action,
      entityType: row.entity_type,
      entityId: row.entity_id,
      source: row.source,
      previousValue: row.previous_value,
      newValue: row.new_value,
      listingName: found?.name ?? null,
      listingStatus: found?.status ?? null
    };
  });
}
