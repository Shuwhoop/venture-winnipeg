// Pure helpers for the admin "Add one" form and CSV upload.
// No runtime imports, so the Node test runner can load this file directly.

export type ListingEntityType = "place" | "event";

export type Coordinates = {
  latitude: number;
  longitude: number;
};

export const WEEKDAYS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday"
] as const;

export type Weekday = (typeof WEEKDAYS)[number];

// Manitoba adopted permanent UTC-5 (Manitoba Standard Time) in November 2026.
// Writing the offset explicitly keeps event times correct even on devices
// whose timezone data predates that change.
export const WINNIPEG_UTC_OFFSET = "-05:00";

const WINNIPEG_BOUNDS = {
  minLatitude: 49.7,
  maxLatitude: 50.1,
  minLongitude: -97.5,
  maxLongitude: -96.8
};

function toCoordinates(
  latitudeText: string,
  longitudeText: string
): Coordinates | null {
  const latitude = Number(latitudeText);
  const longitude = Number(longitudeText);

  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    return null;
  }

  return { latitude, longitude };
}

/**
 * Reads coordinates from plain "lat, lng" text or a full Google Maps URL.
 * Prefers the place pin (!3d…!4d…) over the map's camera centre (@lat,lng).
 * Short share links (maps.app.goo.gl) don't contain coordinates and return null.
 */
export function parseCoordinates(input: string): Coordinates | null {
  const text = input.trim();

  if (!text) {
    return null;
  }

  const pin = text.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);

  if (pin) {
    return toCoordinates(pin[1], pin[2]);
  }

  const query = text.match(
    /[?&](?:q|query|ll|destination)=(-?\d+(?:\.\d+)?)(?:,|%2C)\s*(-?\d+(?:\.\d+)?)/i
  );

  if (query) {
    return toCoordinates(query[1], query[2]);
  }

  const camera = text.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);

  if (camera) {
    return toCoordinates(camera[1], camera[2]);
  }

  const plain = text.match(/^\(?\s*(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)\s*\)?$/);

  if (plain) {
    return toCoordinates(plain[1], plain[2]);
  }

  return null;
}

export function isShortMapsLink(input: string): boolean {
  return /maps\.app\.goo\.gl|goo\.gl\/maps/i.test(input);
}

export function isInWinnipeg(coordinates: Coordinates): boolean {
  return (
    coordinates.latitude >= WINNIPEG_BOUNDS.minLatitude &&
    coordinates.latitude <= WINNIPEG_BOUNDS.maxLatitude &&
    coordinates.longitude >= WINNIPEG_BOUNDS.minLongitude &&
    coordinates.longitude <= WINNIPEG_BOUNDS.maxLongitude
  );
}

function escapeCsvValue(value: string): string {
  return /[",\r\n]/.test(value)
    ? `"${value.replace(/"/g, '""')}"`
    : value;
}

/** Builds a header row plus one data row, skipping empty values. */
export function buildCsv(record: Record<string, string>): string {
  const columns = Object.keys(record).filter(
    (column) => record[column].trim() !== ""
  );

  return [
    columns.map(escapeCsvValue).join(","),
    columns.map((column) => escapeCsvValue(record[column].trim())).join(",")
  ].join("\n");
}

/**
 * Guesses whether a CSV holds places or events from its header row,
 * so an upload on the wrong tab is caught before preview.
 */
export function detectCsvEntityType(
  csvText: string
): ListingEntityType | null {
  const firstLine = csvText.replace(/^﻿/, "").split(/\r?\n/, 1)[0] ?? "";
  const headers = new Set(
    firstLine
      .split(",")
      .map((header) => header.trim().replace(/^"|"$/g, "").toLowerCase())
  );

  const looksLikeEvent =
    headers.has("start_at") ||
    (headers.has("title") && (headers.has("venue_name") || headers.has("venue_slug")));
  const looksLikePlace =
    headers.has("address_line1") ||
    (headers.has("name") && headers.has("latitude"));

  if (looksLikeEvent && !looksLikePlace) {
    return "event";
  }

  if (looksLikePlace && !looksLikeEvent) {
    return "place";
  }

  return null;
}

/** "2026-12-05" + "19:30" → "2026-12-05T19:30:00-05:00" */
export function buildWinnipegTimestamp(
  date: string,
  time: string
): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) {
    return null;
  }

  return `${date}T${time}:00${WINNIPEG_UTC_OFFSET}`;
}

/**
 * Builds the end timestamp. An end time earlier than the start time is
 * treated as finishing after midnight on the next day.
 */
export function buildEventEnd(
  date: string,
  startTime: string,
  endTime: string
): string | null {
  if (!endTime) {
    return null;
  }

  if (endTime > startTime) {
    return buildWinnipegTimestamp(date, endTime);
  }

  const [year, month, day] = date.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + 1));
  const nextDate = next.toISOString().slice(0, 10);

  return buildWinnipegTimestamp(nextDate, endTime);
}

/**
 * Same hours every open day, with some days closed. Returns "" when no
 * hours were entered, so the importer records hours as missing.
 */
export function buildWeeklyHours(
  opens: string,
  closes: string,
  closedDays: readonly Weekday[]
): string {
  if (!opens || !closes) {
    return "";
  }

  const closed = new Set(closedDays);
  const hours: Record<string, { open: string; close: string } | { closed: true }> = {};

  for (const day of WEEKDAYS) {
    hours[day] = closed.has(day)
      ? { closed: true }
      : { open: opens, close: closes };
  }

  return JSON.stringify(hours);
}

export function slugifyTitle(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);
}

/**
 * Slug for one event date. Includes the start time so a matinee and an
 * evening show on the same day get different slugs.
 * "Nutcracker", "2026-12-19", "18:30" -> "nutcracker-2026-12-19-1830"
 */
export function buildEventSlug(title: string, date: string, startTime: string): string {
  const time = startTime.replace(/[^0-9]/g, "");
  return [slugifyTitle(title), date, time].filter(Boolean).join("-");
}

const FIELD_HINTS: readonly [field: string, pattern: RegExp][] = [
  ["name", /\bname is required|place with this (slug|name)/i],
  ["title", /\btitle is required|event with this (slug|title)/i],
  ["short_description", /short_description/i],
  ["primary_category", /primary_category/i],
  ["address_line1", /address_line1/i],
  ["location", /latitude|longitude/i],
  ["source_url", /source_url|source URL/i],
  ["venue_name", /venue_slug or venue_name/i],
  ["start_at", /start_at|starts in the past/i],
  ["end_at", /end_at/i],
  ["organizer_name", /organizer_name/i],
  ["price", /price_type|price_cad/i],
  ["weekly_hours_json", /weekly_hours_json/i]
];

/** Sorts importer messages onto the form field they belong to. */
export function groupMessagesByField(
  messages: readonly string[]
): Record<string, string[]> {
  const grouped: Record<string, string[]> = {};

  for (const message of messages) {
    const match = FIELD_HINTS.find(([, pattern]) => pattern.test(message));
    const field = match ? match[0] : "general";
    grouped[field] = [...(grouped[field] ?? []), message.replace(/^ERROR:\s*/, "")];
  }

  return grouped;
}
