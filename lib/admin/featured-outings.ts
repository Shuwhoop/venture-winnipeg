import "server-only";

import {
  getSupabaseAdminClient
} from "@/lib/supabase/admin";

import type {
  FeaturedOutingInput,
  FeaturedOutingStatus
} from "./featured-outing-form";

export type FeaturedStopView = {
  type: "event" | "place";
  id: string;
  name: string;
  listingStatus: string;
  note: string | null;
};

export type FeaturedOutingView = {
  id: string;
  title: string;
  description: string | null;
  sponsorName: string | null;
  startsOn: string;
  endsOn: string;
  status: FeaturedOutingStatus;
  updatedAt: string;
  stops: FeaturedStopView[];
};

export type FeaturedListingOption = {
  type: "event" | "place";
  id: string;
  label: string;
};

type StopRow = {
  sort_order: number;
  note: string | null;
  event_id: string | null;
  place_id: string | null;
  events: { title: string; status: string } | null;
  places: { name: string; status: string } | null;
};

type OutingRow = {
  id: string;
  title: string;
  description: string | null;
  sponsor_name: string | null;
  starts_on: string;
  ends_on: string;
  status: FeaturedOutingStatus;
  updated_at: string;
  featured_outing_stops: StopRow[] | null;
};

export async function getFeaturedOutings(): Promise<FeaturedOutingView[]> {
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase
    .from("featured_outings")
    .select(`
      id, title, description, sponsor_name, starts_on, ends_on, status, updated_at,
      featured_outing_stops (
        sort_order, note, event_id, place_id,
        events ( title, status ),
        places ( name, status )
      )
    `)
    .order("starts_on", { ascending: false })
    .limit(100);

  if (error) {
    console.error("Featured outings could not be loaded", error);
    return [];
  }

  return ((data ?? []) as unknown as OutingRow[]).map((row) => ({
    id: row.id,
    title: row.title,
    description: row.description,
    sponsorName: row.sponsor_name,
    startsOn: row.starts_on,
    endsOn: row.ends_on,
    status: row.status,
    updatedAt: row.updated_at,
    stops: [...(row.featured_outing_stops ?? [])]
      .sort((first, second) => first.sort_order - second.sort_order)
      .map((stop) => ({
        type: stop.event_id ? "event" : "place",
        id: (stop.event_id ?? stop.place_id) as string,
        name: stop.events?.title ?? stop.places?.name ?? "Unknown listing",
        listingStatus: stop.events?.status ?? stop.places?.status ?? "unknown",
        note: stop.note
      }))
  }));
}

const dateLabel = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Winnipeg",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit"
});

// Published listings the admin can pick as stops: upcoming events and places.
export async function getFeaturedListingOptions(): Promise<FeaturedListingOption[]> {
  const supabase = getSupabaseAdminClient();
  const [events, places] = await Promise.all([
    supabase
      .from("events")
      .select("id, title, start_at")
      .eq("status", "published")
      .gt("expires_at", new Date().toISOString())
      .order("start_at", { ascending: true })
      .limit(1000),
    supabase
      .from("places")
      .select("id, name, neighbourhood")
      .eq("status", "published")
      .order("name", { ascending: true })
      .limit(5000)
  ]);

  if (events.error || places.error) {
    console.error("Featured listing options could not be loaded", events.error ?? places.error);
  }

  return [
    ...(places.data ?? []).map((place) => ({
      type: "place" as const,
      id: String(place.id),
      label: `${place.name}${place.neighbourhood ? ` · ${place.neighbourhood}` : ""} (place)`
    })),
    ...(events.data ?? []).map((event) => ({
      type: "event" as const,
      id: String(event.id),
      label: `${event.title} · ${dateLabel.format(new Date(String(event.start_at)))} (event)`
    }))
  ];
}

// A published outing may only point at listings the public can see.
export async function findUnpublishedStops(
  stops: FeaturedOutingInput["stops"]
): Promise<number> {
  const eventIds = stops.filter((stop) => stop.type === "event").map((stop) => stop.id);
  const placeIds = stops.filter((stop) => stop.type === "place").map((stop) => stop.id);
  const supabase = getSupabaseAdminClient();

  const [events, places] = await Promise.all([
    eventIds.length
      ? supabase
          .from("events")
          .select("id")
          .in("id", eventIds)
          .eq("status", "published")
          .gt("expires_at", new Date().toISOString())
      : Promise.resolve({ data: [], error: null }),
    placeIds.length
      ? supabase
          .from("places")
          .select("id")
          .in("id", placeIds)
          .eq("status", "published")
      : Promise.resolve({ data: [], error: null })
  ]);

  if (events.error || places.error) {
    throw events.error ?? places.error;
  }

  return stops.length - (events.data?.length ?? 0) - (places.data?.length ?? 0);
}

export async function saveFeaturedOuting(
  id: string | null,
  input: FeaturedOutingInput,
  adminId: string
): Promise<string> {
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase.rpc("save_featured_outing", {
    p_id: id,
    p_title: input.title,
    p_description: input.description,
    p_sponsor_name: input.sponsorName,
    p_starts_on: input.startsOn,
    p_ends_on: input.endsOn,
    p_status: input.status,
    p_stops: input.stops,
    p_admin_id: adminId
  });

  if (error) {
    throw error;
  }

  return String(data);
}
