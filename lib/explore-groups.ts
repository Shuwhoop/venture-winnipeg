import type { Listing } from "@/lib/types";

export type ExploreGroup = {
  key: "events" | "open" | "more";
  title: string;
  listings: Listing[];
};

// Splits Explore results into sections for the list view, keeping the
// incoming order inside each section. Events first, then places open now,
// then the rest. Empty sections are dropped.
export function groupExploreListings(listings: Listing[]): ExploreGroup[] {
  const events: Listing[] = [];
  const open: Listing[] = [];
  const more: Listing[] = [];

  for (const listing of listings) {
    if (listing.type === "event") {
      events.push(listing);
    } else if (listing.isOpenNow === true) {
      open.push(listing);
    } else {
      more.push(listing);
    }
  }

  const groups: ExploreGroup[] = [
    { key: "events", title: "Events", listings: events },
    { key: "open", title: "Open now", listings: open },
    {
      key: "more",
      title: events.length || open.length ? "More places" : "Places",
      listings: more
    }
  ];

  return groups.filter((group) => group.listings.length > 0);
}
