import "server-only";

import {
  eventFields,
  eventToListing,
  type EventRow
} from "@/lib/data/events";
import {
  convertPlaceToListing,
  placeFields,
  type PlaceRow
} from "@/lib/data/places";
import {
  getWinnipegDateKey,
  MIN_VISIBLE_FEATURED_STOPS,
  pickLiveFeaturedOuting,
  type FeaturedOutingCard,
  type FeaturedOutingStop
} from "@/lib/featured-outing";
import { reportDataAccessError } from "@/lib/network-errors";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import type { Listing } from "@/lib/types";

type OutingRow = {
  id: string;
  title: string;
  description: string | null;
  sponsor_name: string | null;
  starts_on: string;
  ends_on: string;
  status: string;
  updated_at: string;
  featured_outing_stops: Array<{
    sort_order: number;
    note: string | null;
    event_id: string | null;
    place_id: string | null;
  }> | null;
};

// This week's featured outing for the Today page, or null when none is live,
// fewer than 2 of its stops are still public, or anything fails (the Today
// page must never break because of this card).
export async function getLiveFeaturedOuting(
  now = new Date()
): Promise<FeaturedOutingCard | null> {
  const supabase = getSupabaseAdminClient();
  const todayKey = getWinnipegDateKey(now);

  const { data, error } = await supabase
    .from("featured_outings")
    .select(`
      id, title, description, sponsor_name, starts_on, ends_on, status, updated_at,
      featured_outing_stops ( sort_order, note, event_id, place_id )
    `)
    .eq("status", "published")
    .lte("starts_on", todayKey)
    .gte("ends_on", todayKey)
    .limit(10);

  if (error) {
    reportDataAccessError("Unable to load the featured outing", error);
    return null;
  }

  const rows = (data ?? []) as unknown as OutingRow[];
  const live = pickLiveFeaturedOuting(
    rows.map((row) => ({
      row,
      id: row.id,
      status: row.status,
      startsOn: row.starts_on,
      endsOn: row.ends_on,
      updatedAt: row.updated_at
    })),
    todayKey
  )?.row;

  if (!live) {
    return null;
  }

  const stopRows = [...(live.featured_outing_stops ?? [])].sort(
    (first, second) => first.sort_order - second.sort_order
  );
  const eventIds = stopRows.flatMap((stop) => (stop.event_id ? [stop.event_id] : []));
  const placeIds = stopRows.flatMap((stop) => (stop.place_id ? [stop.place_id] : []));

  const [events, places] = await Promise.all([
    eventIds.length
      ? supabase
          .from("events")
          .select(eventFields)
          .in("id", eventIds)
          .eq("status", "published")
          .gt("expires_at", now.toISOString())
      : Promise.resolve({ data: [], error: null }),
    placeIds.length
      ? supabase
          .from("places")
          .select(placeFields)
          .in("id", placeIds)
          .eq("status", "published")
      : Promise.resolve({ data: [], error: null })
  ]);

  if (events.error || places.error) {
    reportDataAccessError("Unable to load featured outing stops", events.error ?? places.error);
    return null;
  }

  const byId = new Map<string, Listing>();
  for (const row of (events.data ?? []) as unknown as EventRow[]) {
    byId.set(`event:${row.id}`, eventToListing(row));
  }
  for (const row of (places.data ?? []) as unknown as PlaceRow[]) {
    byId.set(`place:${row.id}`, convertPlaceToListing(row));
  }

  // Keep the admin's order; skip stops that are no longer public.
  const stops: FeaturedOutingStop[] = stopRows.flatMap((stop) => {
    const listing = byId.get(
      stop.event_id ? `event:${stop.event_id}` : `place:${stop.place_id}`
    );
    return listing ? [{ listing, note: stop.note }] : [];
  });

  if (stops.length < MIN_VISIBLE_FEATURED_STOPS) {
    return null;
  }

  return {
    id: live.id,
    title: live.title,
    description: live.description,
    sponsorName: live.sponsor_name,
    startsOn: live.starts_on,
    endsOn: live.ends_on,
    stops
  };
}
