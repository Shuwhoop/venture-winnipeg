// Weekly hours helpers shared by the listing editor form and its save code.
// Pure (no runtime imports) so tests can load it directly.
//
// A day is one of: { open, close }, an array of { open, close } periods
// (split hours such as lunch and dinner), or { closed: true }.

const DAY_NAMES = new Set([
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday"
]);

const TIME = /^\d{2}:\d{2}$/;

export type HoursPeriod = { open: string; close: string };

function readPeriod(value: unknown): HoursPeriod | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const entry = value as Record<string, unknown>;
  const open = typeof entry.open === "string" ? entry.open.trim().slice(0, 5) : "";
  const close = typeof entry.close === "string" ? entry.close.trim().slice(0, 5) : "";

  return TIME.test(open) && TIME.test(close) ? { open, close } : null;
}

/**
 * The periods of a day stored with split hours (two or more periods),
 * or null when the day is a single period, closed or empty.
 */
export function splitPeriods(value: unknown): HoursPeriod[] | null {
  if (!Array.isArray(value)) {
    return null;
  }

  const periods = value.map(readPeriod);

  if (periods.some((period) => period === null)) {
    return null;
  }

  return periods.length > 1 ? (periods as HoursPeriod[]) : null;
}

/** "11:00–14:00, 17:00–22:00" */
export function formatPeriods(periods: readonly HoursPeriod[]): string {
  return periods
    .map((period) => `${period.open}–${period.close}`)
    .join(", ");
}

/**
 * Checks submitted weekly hours and keeps only known days in the stored
 * shape. Throws a readable error for a day with bad times.
 */
export function sanitizeWeeklyHours(
  value: unknown
): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Weekly hours could not be read.");
  }

  const result: Record<string, unknown> = {};

  for (const [day, raw] of Object.entries(value)) {
    if (!DAY_NAMES.has(day) || !raw || typeof raw !== "object") {
      continue;
    }

    if (Array.isArray(raw)) {
      const periods = raw.map(readPeriod);

      if (
        periods.length === 0 ||
        periods.some((period) => period === null)
      ) {
        throw new Error(
          `${day} hours must include valid open and close times.`
        );
      }

      result[day] = periods.length === 1 ? periods[0] : periods;
      continue;
    }

    if ((raw as Record<string, unknown>).closed === true) {
      result[day] = { closed: true };
      continue;
    }

    const period = readPeriod(raw);

    if (!period) {
      throw new Error(
        `${day} hours must include valid open and close times.`
      );
    }

    result[day] = period;
  }

  return result;
}
