/**
 * Venue search for the admin event form. Pure: no imports, so tests can load
 * it directly.
 */

export type VenueOption = {
  slug: string;
  name: string;
  neighbourhood: string | null;
  address: string | null;
  status: string;
};

/** Lowercase, no accents, no punctuation, no leading "the". */
export function normalizeVenueText(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/^the\s+/, "");
}

function scoreVenue(venue: VenueOption, words: string[], phrase: string): number {
  const name = normalizeVenueText(venue.name);
  const extra = normalizeVenueText(`${venue.address ?? ""} ${venue.neighbourhood ?? ""}`);
  const nameWords = name.split(" ");

  let score = 0;
  if (name === phrase) score += 1000;
  else if (name.startsWith(phrase)) score += 500;
  else if (name.includes(phrase)) score += 200;

  for (const word of words) {
    if (nameWords.some((nameWord) => nameWord.startsWith(word))) score += 40;
    else if (name.includes(word)) score += 20;
    else if (extra.includes(word)) score += 5;
    else return 0; // every typed word must match somewhere
  }

  // Published venues first, then shorter names.
  if (venue.status === "published") score += 10;
  return score - name.length / 100;
}

/**
 * Venues matching every typed word (in the name, address or area), best
 * first: exact name, then name starts with it, then contains it.
 */
export function searchVenues(
  venues: readonly VenueOption[],
  query: string,
  limit = 8
): VenueOption[] {
  const phrase = normalizeVenueText(query);
  if (!phrase) return [];
  const words = phrase.split(" ");

  return venues
    .map((venue) => ({ venue, score: scoreVenue(venue, words, phrase) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.venue.name.localeCompare(b.venue.name))
    .slice(0, limit)
    .map((entry) => entry.venue);
}

/** Puts a slug at the front of the recent list, without repeats. */
export function rememberRecentVenue(recent: readonly string[], slug: string, max = 5): string[] {
  return [slug, ...recent.filter((item) => item !== slug)].slice(0, max);
}

/**
 * After the venue list is reloaded, the one venue that wasn't there before
 * (the place just added in another tab). Null when none or several are new.
 */
export function findNewVenue(
  before: readonly VenueOption[],
  after: readonly VenueOption[]
): VenueOption | null {
  const known = new Set(before.map((venue) => venue.slug));
  const added = after.filter((venue) => !known.has(venue.slug));
  return added.length === 1 ? added[0] : null;
}
