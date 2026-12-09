/* Pure helpers for the profile page ("Your Winnipeg" design).
   Type-only imports so tests can load this file directly. */

import type { VisitRecord } from "./visit-history";
import type { GeneratedOutingPlan } from "./saved-outings";
import type { VentureUserPreferences } from "./profile-system";

/** Neighbourhoods the person has been to, most recent first. */
export function exploredAreas(visits: VisitRecord[]): string[] {
  const sorted = [...visits].sort((a, b) =>
    b.visitedAt.localeCompare(a.visitedAt)
  );
  const seen = new Map<string, string>();

  for (const visit of sorted) {
    const area = visit.listingSnapshot?.neighbourhood?.trim();

    if (!area || area.toLowerCase() === "winnipeg") continue;

    const key = area.toLowerCase();

    if (!seen.has(key)) seen.set(key, area);
  }

  return [...seen.values()];
}

/** Progress through the popular areas, and one to try next. */
export function areaProgress(
  explored: string[],
  popular: readonly string[],
  preferred: string[] = []
): { visited: number; total: number; nextToTry: string | null } {
  const been = new Set(explored.map((area) => area.toLowerCase()));
  const visited = popular.filter((area) => been.has(area.toLowerCase())).length;
  const candidates = [...preferred, ...popular];
  const nextToTry =
    candidates.find((area) => area && !been.has(area.toLowerCase())) ?? null;

  return { visited, total: popular.length, nextToTry };
}

/** The soonest saved plan on or after today (dates are YYYY-MM-DD). */
export function nextPlan(
  outings: GeneratedOutingPlan[],
  todayKey: string
): GeneratedOutingPlan | null {
  const upcoming = outings
    .filter((outing) => /^\d{4}-\d{2}-\d{2}$/.test(outing.date) && outing.date >= todayKey)
    .sort((a, b) =>
      `${a.date} ${a.requestedStartTime}`.localeCompare(`${b.date} ${b.requestedStartTime}`)
    );

  return upcoming[0] ?? null;
}

/** One entry per place or event, newest visit first. */
export function recentVisits(visits: VisitRecord[], limit = 10): VisitRecord[] {
  const sorted = [...visits].sort((a, b) =>
    b.visitedAt.localeCompare(a.visitedAt)
  );
  const seen = new Set<string>();
  const result: VisitRecord[] = [];

  for (const visit of sorted) {
    if (seen.has(visit.listingKey)) continue;
    seen.add(visit.listingKey);
    result.push(visit);
    if (result.length >= limit) break;
  }

  return result;
}

/** "Exploring since March" (this year) or "Exploring since March 2025". */
export function memberSince(createdAt: string | null, now = new Date()): string | null {
  if (!createdAt) return null;

  const date = new Date(createdAt);

  if (!Number.isFinite(date.getTime())) return null;

  const sameYear = date.getFullYear() === now.getFullYear();
  const label = new Intl.DateTimeFormat("en-CA", {
    month: "long",
    year: sameYear ? undefined : "numeric",
    timeZone: "America/Winnipeg"
  }).format(date);

  return `Exploring since ${label}`;
}

/** "Today", "Yesterday", "3 days ago", else "Nov 28". */
export function visitedLabel(visitedAt: string, now = new Date()): string {
  const date = new Date(visitedAt);

  if (!Number.isFinite(date.getTime())) return "";

  const dayKey = (value: Date) =>
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Winnipeg",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(value);
  const days = Math.round(
    (Date.parse(dayKey(now)) - Date.parse(dayKey(date))) / 86_400_000
  );

  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;

  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Winnipeg",
    month: "short",
    day: "numeric"
  }).format(date);
}

const BUDGET_LABELS: Record<VentureUserPreferences["defaultBudget"], string | null> = {
  free: "Free things",
  "under-40": "Under $40",
  "under-80": "Under $80",
  flexible: null
};

/** The short chips under "Your taste". */
export function tasteChips(preferences: VentureUserPreferences, limit = 8): string[] {
  const chips = [
    ...preferences.interests,
    ...preferences.outingStyles,
    ...preferences.cuisines,
    BUDGET_LABELS[preferences.defaultBudget],
    preferences.alcoholFree ? "Alcohol-free" : null,
    ...preferences.dietaryNeeds
  ].filter((chip): chip is string => Boolean(chip));

  return [...new Set(chips)].slice(0, limit);
}
