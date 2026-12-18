/* "Been" list and the quick reaction asked after "Been here".
   Pure (type-only imports) so tests can load this file directly. */

import type { VisitRecord } from "./visit-history";

export type VisitReaction = "loved" | "fine" | "skip";

/* Stored in the existing personal_rating (1-5) and would_return columns,
   so no database change is needed. */
export const VISIT_REACTIONS: ReadonlyArray<{
  value: VisitReaction;
  label: string;
  rating: number;
  wouldReturn: boolean | null;
}> = [
  { value: "loved", label: "Loved it", rating: 5, wouldReturn: true },
  { value: "fine", label: "It was fine", rating: 3, wouldReturn: null },
  { value: "skip", label: "Not for me", rating: 1, wouldReturn: false }
];

export function reactionFromRating(
  rating: number | null | undefined
): VisitReaction | null {
  if (typeof rating !== "number" || !Number.isFinite(rating)) return null;
  if (rating >= 4) return "loved";
  if (rating >= 2) return "fine";
  return "skip";
}

export function reactionLabel(reaction: VisitReaction | null): string | null {
  return VISIT_REACTIONS.find((item) => item.value === reaction)?.label ?? null;
}

export type BeenEntry = {
  /* The newest visit: its snapshot, date and id. */
  latest: VisitRecord;
  /* How many visits are logged for this place or event. */
  count: number;
  /* The newest reaction given on any visit, if any. */
  reaction: VisitReaction | null;
};

/** One entry per place or event, newest visit first. */
export function beenEntries(visits: VisitRecord[]): BeenEntry[] {
  const sorted = [...visits].sort((a, b) =>
    b.visitedAt.localeCompare(a.visitedAt)
  );
  const byKey = new Map<string, BeenEntry>();

  for (const visit of sorted) {
    const existing = byKey.get(visit.listingKey);
    const reaction = reactionFromRating(visit.personalRating);

    if (existing) {
      existing.count += 1;
      if (!existing.reaction && reaction) existing.reaction = reaction;
    } else {
      byKey.set(visit.listingKey, { latest: visit, count: 1, reaction });
    }
  }

  return [...byKey.values()];
}

export type BeenFilter = "all" | "loved" | "unrated";

export function filterBeenEntries(
  entries: BeenEntry[],
  filter: BeenFilter
): BeenEntry[] {
  if (filter === "loved") return entries.filter((entry) => entry.reaction === "loved");
  if (filter === "unrated") return entries.filter((entry) => entry.reaction === null);
  return entries;
}

/** The next unrated place to ask about (newest first), skipping any the
    person passed on, and how many unrated ones are left including it. */
export function nextToRate(
  entries: BeenEntry[],
  skippedKeys: string[] = []
): { next: BeenEntry | null; remaining: number } {
  const skipped = new Set(skippedKeys);
  const unrated = entries.filter(
    (entry) => entry.reaction === null && !skipped.has(entry.latest.listingKey)
  );

  return { next: unrated[0] ?? null, remaining: unrated.length };
}
