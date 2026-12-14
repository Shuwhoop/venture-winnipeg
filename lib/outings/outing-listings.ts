// The outing builder needs every published event and place. If either list
// fails to load, the builder must say so, not plan from a half-empty list
// and tell the person "no matches". Pure (loaders passed in) so tests can
// load it directly.

import type { Listing } from "../types.ts";

export const OUTING_LISTINGS_UNAVAILABLE =
  "Venture couldn't load places and events right now. Please try again.";

/**
 * Loads events and places together. Each loader returns null when its
 * list couldn't be read; then this returns null too.
 */
export async function loadOutingListings(
  loadEvents: () => Promise<Listing[] | null>,
  loadPlaces: () => Promise<Listing[] | null>
): Promise<{ events: Listing[]; places: Listing[] } | null> {
  const [events, places] = await Promise.all([loadEvents(), loadPlaces()]);

  if (!events || !places) {
    return null;
  }

  return { events, places };
}
