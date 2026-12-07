// Pure date helpers for the Today page's "This week" day picker.
// Winnipeg is permanently UTC-5, so day boundaries use a fixed offset.
// Type-only imports so tests can load this file directly with Node.
import type { Listing } from "./types";

export const WINNIPEG_TIME_ZONE = "America/Winnipeg";
const WINNIPEG_OFFSET = "-05:00";
const DAY_MS = 24 * 60 * 60 * 1000;
// An event with no end time stays "on" for this long after it starts.
const DEFAULT_EVENT_LENGTH_MS = 2 * 60 * 60 * 1000;

export type ScheduleDay = {
  key: string; // YYYY-MM-DD in Winnipeg
  label: string; // "Today", "Tomorrow" or a short weekday
  weekday: string; // "Mon"
  dayOfMonth: string; // "7"
  events: Listing[];
};

export function winnipegDayKey(ms: number) {
  // en-CA formats dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: WINNIPEG_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(ms);
}

export function dayStartMs(key: string) {
  return Date.parse(`${key}T00:00:00${WINNIPEG_OFFSET}`);
}

function eventStart(listing: Listing) {
  return Date.parse(listing.startAt ?? "");
}

function eventEnd(listing: Listing) {
  const end = Date.parse(listing.endAt ?? "");
  const start = eventStart(listing);
  return Number.isFinite(end) && end > start
    ? end
    : start + DEFAULT_EVENT_LENGTH_MS;
}

/** True when the event runs at some point on this day and hasn't ended yet. */
export function isEventOnDay(listing: Listing, key: string, now: number) {
  const start = eventStart(listing);
  if (!Number.isFinite(start)) {
    return false;
  }
  const dayStart = dayStartMs(key);
  const dayEnd = dayStart + DAY_MS;
  const end = eventEnd(listing);
  const hasRealEnd = Number.isFinite(Date.parse(listing.endAt ?? ""));
  // Without an end time, only list the event on the day it starts.
  const touchesDay = hasRealEnd
    ? start < dayEnd && end > dayStart
    : start >= dayStart && start < dayEnd;
  return touchesDay && end > now;
}

/**
 * The next `count` days starting today, each with its events: ones that
 * start that day first (by time), then longer ones already running.
 */
export function buildWeekSchedule(
  events: Listing[],
  now: number,
  count = 7
): ScheduleDay[] {
  const todayKey = winnipegDayKey(now);
  const todayStart = dayStartMs(todayKey);
  const days: ScheduleDay[] = [];

  for (let index = 0; index < count; index += 1) {
    // Noon avoids any edge rounding when stepping whole days.
    const key = winnipegDayKey(todayStart + index * DAY_MS + DAY_MS / 2);
    const dayStart = dayStartMs(key);
    const middle = dayStart + DAY_MS / 2;
    const weekday = new Intl.DateTimeFormat("en-CA", {
      timeZone: WINNIPEG_TIME_ZONE,
      weekday: "short"
    })
      .format(middle)
      .replace(".", "");
    const dayOfMonth = new Intl.DateTimeFormat("en-CA", {
      timeZone: WINNIPEG_TIME_ZONE,
      day: "numeric"
    }).format(middle);

    const dayEvents = events
      .filter((listing) => isEventOnDay(listing, key, now))
      .sort((first, second) => {
        const firstStartsToday = eventStart(first) >= dayStart;
        const secondStartsToday = eventStart(second) >= dayStart;
        if (firstStartsToday !== secondStartsToday) {
          return firstStartsToday ? -1 : 1;
        }
        return firstStartsToday
          ? eventStart(first) - eventStart(second)
          : eventEnd(first) - eventEnd(second);
      });

    days.push({
      key,
      label: index === 0 ? "Today" : index === 1 ? "Tomorrow" : weekday,
      weekday,
      dayOfMonth,
      events: dayEvents
    });
  }

  return days;
}

function formatTime(ms: number) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: WINNIPEG_TIME_ZONE,
    hour: "numeric",
    minute: "2-digit"
  }).format(ms);
}

function formatShortDate(ms: number) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: WINNIPEG_TIME_ZONE,
    month: "short",
    day: "numeric"
  }).format(ms);
}

/** Short "when" text for an event on a given day, e.g. "7:00 p.m.", "On now · until 9:00 p.m.", "Until Dec 20". */
export function describeEventTimeOnDay(
  listing: Listing,
  key: string,
  now: number
) {
  const start = eventStart(listing);
  const end = eventEnd(listing);
  const hasRealEnd = Number.isFinite(Date.parse(listing.endAt ?? ""));
  const dayStart = dayStartMs(key);
  const dayEnd = dayStart + DAY_MS;
  const endsThisDay = end <= dayEnd;

  const isToday = now >= dayStart && now < dayEnd;

  if (isToday && start <= now && now < end) {
    if (!hasRealEnd) {
      return `Started ${formatTime(start)}`;
    }
    return endsThisDay
      ? `On now · until ${formatTime(end)}`
      : `On now · until ${formatShortDate(end - 1)}`;
  }

  if (start < dayStart) {
    return endsThisDay && hasRealEnd
      ? `Until ${formatTime(end)}`
      : `Runs until ${formatShortDate(end - 1)}`;
  }

  return formatTime(start);
}
