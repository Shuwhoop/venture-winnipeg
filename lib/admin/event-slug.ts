// A CSV event row with no slug gets one from its title plus its Winnipeg
// date and start time ("nutcracker-2026-12-19-1830"), the same shape the
// "Fill in a form" option builds. Without the time, repeat performances
// of one show would share a slug and all but the first would be skipped.
//
// Manitoba is permanently UTC-5, so local time is a fixed offset.
const WINNIPEG_OFFSET_MS = -5 * 60 * 60 * 1000;
const MAX_SLUG_LENGTH = 120;

export function eventSlugSuffix(startAt: string | null): string {
  if (!startAt) {
    return "";
  }

  const parsed = new Date(startAt);

  if (!Number.isFinite(parsed.getTime())) {
    return "";
  }

  // "2026-12-19T18:30:00.000Z" (shifted to Winnipeg) -> "2026-12-19-1830"
  const local = new Date(parsed.getTime() + WINNIPEG_OFFSET_MS).toISOString();
  return `${local.slice(0, 10)}-${local.slice(11, 13)}${local.slice(14, 16)}`;
}

// titleSlug is the already-slugified title. An empty titleSlug stays empty,
// so a missing title is still reported as an error.
export function buildCsvEventSlug(titleSlug: string, startAt: string | null): string {
  const suffix = eventSlugSuffix(startAt);

  if (!titleSlug || !suffix) {
    return titleSlug;
  }

  const room = MAX_SLUG_LENGTH - suffix.length - 1;
  const base = titleSlug.slice(0, room).replace(/-+$/, "");
  return `${base}-${suffix}`;
}
