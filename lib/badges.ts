/* Badges earned from "Been" history. They reward going to new parts of
   Winnipeg and new kinds of places, not tapping "Been here" again and
   again: every count is distinct places or events.
   Pure (type-only imports) so tests can load this file directly. */

import type { VisitRecord } from "./visit-history";
import type { LineIconName } from "../components/line-icon";

export type Badge = {
  id: string;
  title: string;
  description: string;
  icon: LineIconName;
  current: number;
  target: number;
  earned: boolean;
};

type BadgeRule = {
  id: string;
  title: string;
  description: string;
  icon: LineIconName;
  target: number;
  count: (facts: BeenFacts) => number;
};

type BeenFacts = {
  /* Distinct listings, newest visit snapshot for each. */
  listings: VisitRecord[];
  /* Distinct popular areas visited (lower case). */
  areas: Set<string>;
  /* Distinct listings per popular area (lower case key). */
  perArea: Map<string, number>;
  /* Distinct listings with a reaction. */
  rated: number;
};

function countPlaceTypes(facts: BeenFacts, types: string[]) {
  return facts.listings.filter(
    (visit) =>
      visit.listingType === "restaurant" &&
      types.includes(visit.listingSnapshot.placeType ?? "")
  ).length;
}

const BASE_RULES: BadgeRule[] = [
  {
    id: "first-stop",
    title: "First stop",
    description: "Mark your first place as Been.",
    icon: "route",
    target: 1,
    count: (facts) => facts.listings.length
  },
  {
    id: "area-hopper",
    title: "Neighbourhood hopper",
    description: "Go to places in 3 popular areas.",
    icon: "pin",
    target: 3,
    count: (facts) => facts.areas.size
  },
  {
    id: "city-explorer",
    title: "City explorer",
    description: "Go to places in 6 popular areas.",
    icon: "map",
    target: 6,
    count: (facts) => facts.areas.size
  },
  {
    id: "all-of-winnipeg",
    title: "All of Winnipeg",
    description: "Go to places in every popular area.",
    icon: "map",
    target: 12,
    count: (facts) => facts.areas.size
  },
  {
    id: "coffee-crawl",
    title: "Coffee crawl",
    description: "Go to 5 cafés or bakeries.",
    icon: "food",
    target: 5,
    count: (facts) => countPlaceTypes(facts, ["cafe", "bakery_dessert"])
  },
  {
    id: "night-owl",
    title: "Night owl",
    description: "Go to 5 bars, pubs or breweries.",
    icon: "drinks",
    target: 5,
    count: (facts) => countPlaceTypes(facts, ["bar_pub", "brewery"])
  },
  {
    id: "dressed-up",
    title: "Dressed up",
    description: "Go to 3 fine dining spots.",
    icon: "food",
    target: 3,
    count: (facts) => countPlaceTypes(facts, ["fine_dining"])
  },
  {
    id: "out-and-about",
    title: "Out and about",
    description: "Go to 3 attractions or activities.",
    icon: "walk",
    target: 3,
    count: (facts) => countPlaceTypes(facts, ["activity", "attraction"])
  },
  {
    id: "front-row",
    title: "Front row",
    description: "Go to 5 events.",
    icon: "event",
    target: 5,
    count: (facts) =>
      facts.listings.filter((visit) => visit.listingType === "event").length
  },
  {
    id: "critic",
    title: "Local critic",
    description: "Say how 10 places were.",
    icon: "details",
    target: 10,
    count: (facts) => facts.rated
  }
];

function areaSlug(area: string) {
  return area.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function areaRules(popularAreas: readonly string[]): BadgeRule[] {
  return popularAreas.map((area) => ({
    id: `area-${areaSlug(area)}`,
    title: `${area} regular`,
    description: `Go to 3 places in ${area}.`,
    icon: "pin" as const,
    target: 3,
    count: (facts: BeenFacts) => facts.perArea.get(area.toLowerCase()) ?? 0
  }));
}

function collectFacts(
  visits: VisitRecord[],
  popularAreas: readonly string[]
): BeenFacts {
  const popular = new Set(popularAreas.map((area) => area.toLowerCase()));
  const sorted = [...visits].sort((a, b) => b.visitedAt.localeCompare(a.visitedAt));
  const byKey = new Map<string, VisitRecord>();
  const ratedKeys = new Set<string>();

  for (const visit of sorted) {
    if (!byKey.has(visit.listingKey)) byKey.set(visit.listingKey, visit);
    if (typeof visit.personalRating === "number") ratedKeys.add(visit.listingKey);
  }

  const listings = [...byKey.values()];
  const areas = new Set<string>();
  const perArea = new Map<string, number>();

  for (const visit of listings) {
    const area = visit.listingSnapshot?.neighbourhood?.trim().toLowerCase();

    if (!area || !popular.has(area)) continue;

    areas.add(area);
    perArea.set(area, (perArea.get(area) ?? 0) + 1);
  }

  return { listings, areas, perArea, rated: ratedKeys.size };
}

/** Every badge with progress, in display order. */
export function computeBadges(
  visits: VisitRecord[],
  popularAreas: readonly string[]
): Badge[] {
  const facts = collectFacts(visits, popularAreas);

  return [...BASE_RULES, ...areaRules(popularAreas)].map((rule) => {
    const current = Math.min(rule.count(facts), rule.target);

    return {
      id: rule.id,
      title: rule.title,
      description: rule.description,
      icon: rule.icon,
      current,
      target: rule.target,
      earned: current >= rule.target
    };
  });
}

/** Unearned badges closest to done (started ones first). */
export function nextBadges(badges: Badge[], limit = 3): Badge[] {
  return badges
    .filter((badge) => !badge.earned)
    .map((badge, index) => ({ badge, index }))
    .sort((a, b) => {
      const share = (item: Badge) => item.current / item.target;
      return share(b.badge) - share(a.badge) || a.index - b.index;
    })
    .slice(0, limit)
    .map((item) => item.badge);
}

/** Badges earned in `after` that were not earned in `before`. */
export function newlyEarned(before: Badge[], after: Badge[]): Badge[] {
  const had = new Set(before.filter((badge) => badge.earned).map((badge) => badge.id));
  return after.filter((badge) => badge.earned && !had.has(badge.id));
}
