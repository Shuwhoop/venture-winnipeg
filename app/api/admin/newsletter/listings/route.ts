import { NextResponse } from "next/server";

import { getVentureAdmin } from "@/lib/auth/admin";
import type { NewsletterListingOption } from "@/lib/newsletter/editorial-draft";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const DAY_MS = 24 * 60 * 60 * 1000;

// Keeps letters, numbers, spaces and dashes so the text is safe in a filter.
function searchPattern(value: string): string {
  const text = value
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  return text ? `%${text}%` : "";
}

function venueName(venue: unknown): string | null {
  const row = Array.isArray(venue) ? venue[0] : venue;
  return row && typeof row === "object" && "name" in row && typeof row.name === "string"
    ? row.name
    : null;
}

// Published Venture listings the studio can turn into stories. With no
// search text it lists events in the next two weeks, soonest first.
export async function GET(request: Request) {
  const admin = await getVentureAdmin();
  if (!admin) {
    return NextResponse.json({ error: "Administrator access is required." }, { status: 401 });
  }

  const query = new URL(request.url).searchParams.get("q") || "";
  const pattern = searchPattern(query);
  const now = new Date();
  const supabase = getSupabaseAdminClient();

  let events = supabase
    .from("events")
    .select("slug,title,short_description,start_at,end_at,image_url,venue:places(name)")
    .eq("status", "published")
    .gt("expires_at", now.toISOString())
    .order("start_at", { ascending: true })
    .limit(pattern ? 15 : 30);

  events = pattern
    ? events.ilike("title", pattern)
    : events.lte("start_at", new Date(now.getTime() + 14 * DAY_MS).toISOString());

  const [eventResult, placeResult] = await Promise.all([
    events,
    pattern
      ? supabase
          .from("places")
          .select("slug,name,short_description,neighbourhood")
          .eq("status", "published")
          .ilike("name", pattern)
          .order("name", { ascending: true })
          .limit(15)
      : Promise.resolve({ data: [], error: null })
  ]);

  if (eventResult.error || placeResult.error) {
    console.error("Newsletter listing search failed", eventResult.error ?? placeResult.error);
    return NextResponse.json(
      { error: "Venture could not search its listings right now." },
      { status: 500 }
    );
  }

  const listings: NewsletterListingOption[] = [
    ...(eventResult.data ?? []).map((event) => ({
      kind: "event" as const,
      slug: String(event.slug),
      title: String(event.title),
      shortDescription: String(event.short_description || ""),
      startAt: event.start_at ? String(event.start_at) : null,
      endAt: event.end_at ? String(event.end_at) : null,
      venueName: venueName(event.venue),
      imageUrl: event.image_url ? String(event.image_url) : null
    })),
    ...((placeResult.data ?? []) as Array<Record<string, unknown>>).map((place) => ({
      kind: "place" as const,
      slug: String(place.slug),
      title: String(place.name),
      shortDescription: String(place.short_description || ""),
      neighbourhood: place.neighbourhood ? String(place.neighbourhood) : null
    }))
  ];

  return NextResponse.json({ ok: true, listings });
}
