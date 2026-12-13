import type { TidyEvent } from "@/lib/admin/event-tidy";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

type EventRow = {
  id: string;
  title: string;
  status: string;
  start_at: string;
  end_at: string | null;
  expires_at: string | null;
  venue_id: string | null;
  venue: { name: string } | { name: string }[] | null;
};

const PAGE_SIZE = 1000;
const MAX_PAGES = 20;

export const TIDY_EVENT_COLUMNS =
  "id, title, status, start_at, end_at, expires_at, venue_id, venue:places(name)";

export function toTidyEvent(row: EventRow): TidyEvent {
  const venue = Array.isArray(row.venue) ? row.venue[0] : row.venue;
  return {
    id: row.id,
    title: row.title,
    status: row.status,
    startAt: row.start_at,
    endAt: row.end_at,
    expiresAt: row.expires_at,
    venueId: row.venue_id,
    venueName: venue?.name ?? null
  };
}

// Every event that isn't hidden.
export async function loadTidyEvents(): Promise<TidyEvent[]> {
  const supabase = getSupabaseAdminClient();
  const events: TidyEvent[] = [];

  for (let page = 0; page < MAX_PAGES; page += 1) {
    const from = page * PAGE_SIZE;
    const result = await supabase
      .from("events")
      .select(TIDY_EVENT_COLUMNS)
      .neq("status", "archived")
      .order("start_at", { ascending: true })
      .range(from, from + PAGE_SIZE - 1);

    if (result.error) {
      throw new Error(`Could not load events: ${result.error.message}`);
    }

    const rows = (result.data ?? []) as unknown as EventRow[];
    events.push(...rows.map(toTidyEvent));

    if (rows.length < PAGE_SIZE) break;
  }

  return events;
}
