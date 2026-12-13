import {
  planUndo,
  type ActivityFilter,
  type UndoListingNow
} from "@/lib/admin/activity-log";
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
  // Whether the Undo button shows (see planUndo).
  canUndo: boolean;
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

  const listings = await loadListingsNow(placeIds, eventIds);

  return rows.map((row) => {
    const found = listings.get(`${row.entity_type}:${row.entity_id}`);
    const entry = {
      action: row.action,
      entityType: row.entity_type,
      previousValue: row.previous_value,
      newValue: row.new_value
    };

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
      listingStatus: found?.now.status ?? null,
      canUndo: planUndo(entry, found?.now ?? null).ok
    };
  });
}

type ListingNow = { name: string; now: UndoListingNow };

function isOver(startAt: string | null, endAt: string | null, at: Date): boolean {
  const end = new Date(endAt ?? startAt ?? "");
  return Number.isFinite(end.getTime()) && end < at;
}

// Names and the fields undo compares, keyed "place:<id>" / "event:<id>".
export async function loadListingsNow(
  placeIds: string[],
  eventIds: string[]
): Promise<Map<string, ListingNow>> {
  const supabase = getSupabaseAdminClient();
  const [places, events] = await Promise.all([
    placeIds.length
      ? supabase
          .from("places")
          .select("id, name, status, verification_status, neighbourhood, weekly_hours")
          .in("id", placeIds)
      : Promise.resolve({ data: [], error: null }),
    eventIds.length
      ? supabase
          .from("events")
          .select("id, title, status, verification_status, start_at, end_at")
          .in("id", eventIds)
      : Promise.resolve({ data: [], error: null })
  ]);

  // Names are a nicety: if the lookup fails, the log still shows.
  if (places.error) console.error("Activity log place lookup failed", places.error.message);
  if (events.error) console.error("Activity log event lookup failed", events.error.message);

  const result = new Map<string, ListingNow>();
  const at = new Date();

  for (const place of (places.data ?? []) as {
    id: string;
    name: string;
    status: string;
    verification_status: string;
    neighbourhood: string | null;
    weekly_hours: unknown;
  }[]) {
    result.set(`place:${place.id}`, {
      name: place.name,
      now: {
        status: place.status,
        verification_status: place.verification_status,
        neighbourhood: place.neighbourhood,
        weekly_hours: place.weekly_hours
      }
    });
  }

  for (const event of (events.data ?? []) as {
    id: string;
    title: string;
    status: string;
    verification_status: string;
    start_at: string | null;
    end_at: string | null;
  }[]) {
    result.set(`event:${event.id}`, {
      name: event.title,
      now: {
        status: event.status,
        verification_status: event.verification_status,
        eventOver: isOver(event.start_at, event.end_at, at)
      }
    });
  }

  return result;
}
