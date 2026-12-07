// Repeat performances of one show often share a single official page, so an
// event's source URL only counts as a duplicate together with its start time.
// sourceUrlKey is the already-normalised source URL; startAt is any date-time
// string. Returns null when either part is missing or the time is invalid.
export function eventSourceKey(
  sourceUrlKey: string | null,
  startAt: unknown
): string | null {
  if (!sourceUrlKey || typeof startAt !== "string" || !startAt.trim()) {
    return null;
  }

  const parsed = new Date(startAt.trim());

  if (!Number.isFinite(parsed.getTime())) {
    return null;
  }

  return `${sourceUrlKey}|${parsed.toISOString()}`;
}
