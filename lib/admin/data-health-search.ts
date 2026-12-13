// Pure helpers for the Data Health page: which problems are serious, and
// how the repair-queue search matches listings. No server imports, so the
// tests can load this file directly.

// Problems that make a live listing wrong or unusable for the public.
// Everything else (verification, price, stale checks, neighbourhood) is a
// smaller fix that can wait.
export const SERIOUS_ISSUE_CODES: ReadonlySet<string> = new Set([
  "closed-place",
  "past-event",
  "expired-event",
  "missing-coordinates",
  "missing-venue",
  "invalid-hours",
  "missing-source"
]);

export function hasSeriousIssue(issues: readonly { code: string }[]): boolean {
  return issues.some((current) => SERIOUS_ISSUE_CODES.has(current.code));
}

// Lower-case, strip accents and punctuation so "cafe" finds "Café" and
// "joes" finds "Joe's".
export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export type SearchableRecord = {
  name: string;
  category: string;
  neighbourhood: string | null;
  slug: string;
  locationLabel: string | null;
  status: string;
  issues: readonly { label: string }[];
};

// 0 = no match. Higher = better: name starts with the search, then name
// contains every word, then any field contains every word.
export function searchScore(record: SearchableRecord, query: string): number {
  const normalizedQuery = normalizeSearchText(query);

  if (!normalizedQuery) {
    return 1;
  }

  const words = normalizedQuery.split(" ");
  const name = normalizeSearchText(record.name);

  if (name.startsWith(normalizedQuery)) {
    return 3;
  }

  if (words.every((word) => name.includes(word))) {
    return 2;
  }

  const everything = normalizeSearchText(
    [
      record.name,
      record.category.replaceAll("_", " "),
      record.neighbourhood ?? "",
      record.slug,
      record.locationLabel ?? "",
      record.status,
      ...record.issues.map((current) => current.label)
    ].join(" ")
  );

  return words.every((word) => everything.includes(word)) ? 1 : 0;
}
