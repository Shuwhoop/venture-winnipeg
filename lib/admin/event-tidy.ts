// Sorts events into the Events tidy-up lists. Pure, so
// tests/event-tidy.test.mjs can load it directly.

export type TidyEvent = {
  id: string;
  title: string;
  status: string;
  startAt: string;
  endAt: string | null;
  expiresAt: string | null;
  venueId: string | null;
  venueName: string | null;
};

export type EventTidyReport = {
  // Still "published" but finished: mark them finished.
  overButLive: TidyEvent[];
  // Drafts that start soon: publish or hide them before they happen.
  upcomingDrafts: TidyEvent[];
  // Groups of two or more events that look like the same thing.
  duplicateGroups: TidyEvent[][];
};

export const UPCOMING_DRAFT_DAYS = 14;

// Manitoba is permanently UTC-5.
const WINNIPEG_OFFSET_MS = -5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
// Statuses that are already off the lists.
const SETTLED = new Set(["archived", "expired", "cancelled"]);

function time(value: string | null | undefined): number | null {
  if (!value) return null;
  const parsed = new Date(value).getTime();
  return Number.isFinite(parsed) ? parsed : null;
}

// Over once its end (or start, if it has no end) or its expiry has passed.
export function isEventOver(event: TidyEvent, now: Date): boolean {
  const end = time(event.endAt) ?? time(event.startAt);
  const expires = time(event.expiresAt);
  const at = now.getTime();
  return (end !== null && end < at) || (expires !== null && expires <= at);
}

export function normalizeEventTitle(title: string): string {
  return title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ")
    .replace(/\b(the|a|an)\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function winnipegDate(value: string): string | null {
  const at = time(value);
  return at === null ? null : new Date(at + WINNIPEG_OFFSET_MS).toISOString().slice(0, 10);
}

function startMinute(value: string): string | null {
  const at = time(value);
  return at === null ? null : new Date(at).toISOString().slice(0, 16);
}

// Two events look like duplicates when they are at the same venue at the
// same minute, or have the same title on the same Winnipeg day. Repeat
// performances on different days are not flagged.
export function findDuplicateEventGroups(events: TidyEvent[]): TidyEvent[][] {
  const parent = events.map((_, index) => index);
  const find = (index: number): number => {
    while (parent[index] !== index) {
      parent[index] = parent[parent[index]];
      index = parent[index];
    }
    return index;
  };
  const join = (first: number, second: number) => {
    parent[find(first)] = find(second);
  };

  const seen = new Map<string, number>();
  const link = (key: string | null, index: number) => {
    if (!key) return;
    const earlier = seen.get(key);
    if (earlier === undefined) {
      seen.set(key, index);
    } else {
      join(index, earlier);
    }
  };

  events.forEach((event, index) => {
    const minute = startMinute(event.startAt);
    const day = winnipegDate(event.startAt);
    const title = normalizeEventTitle(event.title);

    if (event.venueId && minute) link(`venue:${event.venueId}|${minute}`, index);
    if (title && day) link(`title:${title}|${day}`, index);
  });

  const groups = new Map<number, TidyEvent[]>();
  events.forEach((event, index) => {
    const root = find(index);
    groups.set(root, [...(groups.get(root) ?? []), event]);
  });

  return Array.from(groups.values())
    .filter((group) => group.length > 1)
    .map((group) => [...group].sort((first, second) => first.startAt.localeCompare(second.startAt)))
    .sort((first, second) => first[0].startAt.localeCompare(second[0].startAt));
}

export function buildEventTidyReport(events: TidyEvent[], now: Date): EventTidyReport {
  const byStart = (first: TidyEvent, second: TidyEvent) =>
    first.startAt.localeCompare(second.startAt);
  const soon = now.getTime() + UPCOMING_DRAFT_DAYS * DAY_MS;

  const overButLive = events
    .filter((event) => event.status === "published" && isEventOver(event, now))
    .sort(byStart);

  const upcomingDrafts = events
    .filter((event) => {
      const start = time(event.startAt);
      return (
        event.status === "draft" &&
        !isEventOver(event, now) &&
        start !== null &&
        start <= soon
      );
    })
    .sort(byStart);

  // Finished events can't mislead anyone, so only check current ones.
  const current = events.filter(
    (event) => !SETTLED.has(event.status) && !isEventOver(event, now)
  );

  return {
    overButLive,
    upcomingDrafts,
    duplicateGroups: findDuplicateEventGroups(current)
  };
}
