// The public "featured outing" on the Today page: which one is live today
// and how its dates read. Pure and type-only imports, so
// tests/featured-outing.test.mjs can load it directly.
import type { Listing } from "@/lib/types";

export type FeaturedOutingStop = {
  listing: Listing;
  note: string | null;
};

export type FeaturedOutingCard = {
  id: string;
  title: string;
  description: string | null;
  // Set only when a partner paid; the card must then say so.
  sponsorName: string | null;
  startsOn: string;
  endsOn: string;
  stops: FeaturedOutingStop[];
};

// Fewer stops than this (after hiding unpublished or past ones) and the
// card is not shown at all.
export const MIN_VISIBLE_FEATURED_STOPS = 2;

// Manitoba is permanently UTC-5, so "today" there is UTC minus 5 hours.
export function getWinnipegDateKey(now: Date): string {
  return new Date(now.getTime() - 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export type FeaturedOutingWindow = {
  id: string;
  status: string;
  startsOn: string;
  endsOn: string;
  updatedAt: string;
};

// The live outing: published, today inside its dates. If two overlap, the
// one that started most recently wins, then the most recently edited.
export function pickLiveFeaturedOuting<T extends FeaturedOutingWindow>(
  outings: T[],
  todayKey: string
): T | null {
  const live = outings.filter(
    (outing) =>
      outing.status === "published" &&
      outing.startsOn <= todayKey &&
      todayKey <= outing.endsOn
  );

  live.sort(
    (first, second) =>
      second.startsOn.localeCompare(first.startsOn) ||
      second.updatedAt.localeCompare(first.updatedAt)
  );

  return live[0] ?? null;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function parts(dateKey: string) {
  const [year, month, day] = dateKey.split("-").map(Number);
  return { year, month: MONTHS[month - 1] ?? "", day };
}

// "Dec 11", "Dec 11 – 17", "Dec 28 – Jan 3".
export function formatFeaturedDates(startsOn: string, endsOn: string): string {
  const start = parts(startsOn);
  const end = parts(endsOn);

  if (startsOn === endsOn) {
    return `${start.month} ${start.day}`;
  }

  if (start.year === end.year && start.month === end.month) {
    return `${start.month} ${start.day} – ${end.day}`;
  }

  return `${start.month} ${start.day} – ${end.month} ${end.day}`;
}
