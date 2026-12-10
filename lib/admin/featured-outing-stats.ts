// Counts views, taps, saves and shares per featured outing from beta_events rows, for
// the numbers shown to partners. Pure, no imports, so
// tests/featured-outing-stats.test.mjs can load it directly.

export type FeaturedStatsEventRow = {
  session_id: string;
  visitor_id: string | null;
  event_name: string;
  properties: Record<string, unknown> | null;
};

export type FeaturedOutingStats = {
  // Card scrolled into view on the Today page.
  views: number;
  // Different people (browsers) who saw the card.
  viewers: number;
  // Taps on a stop in the card, total and per listing id.
  stopTaps: number;
  stopTapsByListing: Record<string, number>;
  // "Start this outing" taps.
  starts: number;
  // Outing saved from the results page.
  saves: number;
  // Share link made for the outing.
  shares: number;
};

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const FEATURED_PLAN_ID = new RegExp(`^featured-(${UUID})-\\d{4}-\\d{2}-\\d{2}$`, "i");

// Plan ids look like featured-<outingId>-<YYYY-MM-DD> (lib/outings/featured-plan.ts).
export function getOutingIdFromPlanId(planId: unknown): string | null {
  if (typeof planId !== "string") {
    return null;
  }

  return FEATURED_PLAN_ID.exec(planId)?.[1]?.toLowerCase() ?? null;
}

export function emptyFeaturedOutingStats(): FeaturedOutingStats {
  return {
    views: 0,
    viewers: 0,
    stopTaps: 0,
    stopTapsByListing: {},
    starts: 0,
    saves: 0,
    shares: 0
  };
}

function getText(value: unknown): string | null {
  return typeof value === "string" && value ? value : null;
}

export function summarizeFeaturedOutingEvents(
  rows: FeaturedStatsEventRow[]
): Map<string, FeaturedOutingStats> {
  const stats = new Map<string, FeaturedOutingStats>();
  const viewers = new Map<string, Set<string>>();

  function statsFor(outingId: string) {
    let current = stats.get(outingId);

    if (!current) {
      current = emptyFeaturedOutingStats();
      stats.set(outingId, current);
    }

    return current;
  }

  for (const row of rows) {
    const properties = row.properties ?? {};

    // Local dev and preview deploys are tests, not partner numbers.
    if (properties.environment !== "production") {
      continue;
    }

    if (row.event_name === "outing_saved" || row.event_name === "outing_shared") {
      const outingId = getOutingIdFromPlanId(properties.planId);

      if (outingId) {
        statsFor(outingId)[row.event_name === "outing_saved" ? "saves" : "shares"] += 1;
      }

      continue;
    }

    if (properties.source !== "featured-outing") {
      continue;
    }

    const outingId = getText(properties.featuredOutingId)?.toLowerCase();

    if (!outingId) {
      continue;
    }

    const current = statsFor(outingId);

    if (row.event_name === "featured_outing_viewed") {
      current.views += 1;
      const people = viewers.get(outingId) ?? new Set<string>();
      people.add(row.visitor_id ?? row.session_id);
      viewers.set(outingId, people);
    } else if (row.event_name === "listing_card_selected") {
      current.stopTaps += 1;
      const listingId = getText(properties.listingId) ?? "unknown";
      current.stopTapsByListing[listingId] = (current.stopTapsByListing[listingId] ?? 0) + 1;
    } else if (row.event_name === "outing_builder_opened") {
      current.starts += 1;
    }
  }

  for (const [outingId, people] of viewers) {
    statsFor(outingId).viewers = people.size;
  }

  return stats;
}
