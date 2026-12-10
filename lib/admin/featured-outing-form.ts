// Checks what the admin typed into the featured outing form before it is
// saved. Pure, no imports, so tests/featured-outing-form.test.mjs can load it.

export type FeaturedOutingStatus =
  | "draft"
  | "published"
  | "archived";

export type FeaturedStopInput = {
  type: "event" | "place";
  id: string;
  note: string | null;
};

export type FeaturedOutingInput = {
  title: string;
  description: string | null;
  sponsorName: string | null;
  startsOn: string;
  endsOn: string;
  status: FeaturedOutingStatus;
  stops: FeaturedStopInput[];
};

export const MAX_FEATURED_STOPS = 6;
// A feature runs for a few days to a couple of weeks, not open-ended.
export const MAX_FEATURED_DAYS = 31;

const STATUSES = new Set(["draft", "published", "archived"]);
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function text(value: unknown, max: number): string | null {
  if (typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim().replace(/\s+/g, " ");
  return trimmed ? trimmed.slice(0, max) : null;
}

function dayNumber(value: string): number | null {
  if (!DATE_PATTERN.test(value)) {
    return null;
  }
  const time = Date.parse(`${value}T00:00:00Z`);
  if (Number.isNaN(time)) {
    return null;
  }
  // Reject dates like 2026-02-31 that Date quietly rolls over.
  if (new Date(time).toISOString().slice(0, 10) !== value) {
    return null;
  }
  return Math.round(time / 86_400_000);
}

export function parseFeaturedOutingInput(
  raw: unknown
):
  | { ok: true; value: FeaturedOutingInput }
  | { ok: false; error: string } {
  if (!raw || typeof raw !== "object") {
    return { ok: false, error: "The featured outing form was empty." };
  }
  const body = raw as Record<string, unknown>;

  const title = text(body.title, 120);
  if (!title || title.length < 3) {
    return { ok: false, error: "Give the outing a title (at least 3 characters)." };
  }

  const status = typeof body.status === "string" ? body.status : "draft";
  if (!STATUSES.has(status)) {
    return { ok: false, error: "Choose draft, published or archived." };
  }

  const startsOn = typeof body.startsOn === "string" ? body.startsOn : "";
  const endsOn = typeof body.endsOn === "string" ? body.endsOn : "";
  const startDay = dayNumber(startsOn);
  const endDay = dayNumber(endsOn);
  if (startDay === null || endDay === null) {
    return { ok: false, error: "Pick a valid start date and end date." };
  }
  if (endDay < startDay) {
    return { ok: false, error: "The end date is before the start date." };
  }
  if (endDay - startDay + 1 > MAX_FEATURED_DAYS) {
    return { ok: false, error: `A feature can run for at most ${MAX_FEATURED_DAYS} days.` };
  }

  const rawStops = Array.isArray(body.stops) ? body.stops : [];
  if (rawStops.length > MAX_FEATURED_STOPS) {
    return { ok: false, error: `Use at most ${MAX_FEATURED_STOPS} stops.` };
  }

  const stops: FeaturedStopInput[] = [];
  const seen = new Set<string>();
  for (const item of rawStops) {
    const stop = (item ?? {}) as Record<string, unknown>;
    const type = stop.type;
    const id = typeof stop.id === "string" ? stop.id : "";
    if ((type !== "event" && type !== "place") || !UUID_PATTERN.test(id)) {
      return { ok: false, error: "One of the stops is not a real listing. Pick it again from the list." };
    }
    const key = `${type}:${id}`;
    if (seen.has(key)) {
      return { ok: false, error: "The same listing is in the outing twice." };
    }
    seen.add(key);
    stops.push({ type, id, note: text(stop.note, 300) });
  }

  if (status === "published" && stops.length < 2) {
    return { ok: false, error: "A published featured outing needs at least 2 stops." };
  }

  return {
    ok: true,
    value: {
      title,
      description: text(body.description, 600),
      sponsorName: text(body.sponsorName, 120),
      startsOn,
      endsOn,
      status: status as FeaturedOutingStatus,
      stops
    }
  };
}
