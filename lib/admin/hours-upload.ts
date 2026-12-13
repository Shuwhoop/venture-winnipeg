// Plans an hours-sheet upload from the admin page, with the same rules as
// scripts/apply-hours.mjs. Pure (relative .ts imports only), so
// tests/hours-upload.test.mjs can load it directly.

import { DAYS, parseWeek, type DayHours, type Day } from "./hours-sheet.ts";
import { parseCsv } from "./place-decisions.ts";

export type WeeklyHours = Partial<Record<Day, DayHours>>;

export type SheetRow = { id: string; name: string; hours: WeeklyHours };

export type HoursSheet =
  | { ok: true; rows: SheetRow[]; blank: number; warnings: string[] }
  | { ok: false; error: string };

export type HoursPlanItem = SheetRow & { summary: string };

export type HoursPlan = {
  apply: HoursPlanItem[];
  blank: number;
  warnings: string[];
};

// Under the 1 MB server action limit.
export const MAX_SHEET_BYTES = 900_000;
export const MAX_SHEET_ROWS = 2000;

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isEmptyHours(hours: unknown): boolean {
  return (
    hours === null ||
    hours === undefined ||
    (typeof hours === "object" && !Array.isArray(hours) && Object.keys(hours).length === 0)
  );
}

// Reads the sheet: needs id, name, source_link and the seven day columns.
// Rows with hours must have a source link and all 7 days ("closed" counts).
export function readHoursSheet(csvText: string): HoursSheet {
  if (csvText.length > MAX_SHEET_BYTES) {
    return { ok: false, error: "That file is too big. Upload one batch at a time." };
  }

  const [header, ...rows] = parseCsv(csvText.replace(/^﻿/, ""));

  if (!header) {
    return { ok: false, error: "That file is empty." };
  }

  if (rows.length > MAX_SHEET_ROWS) {
    return { ok: false, error: `That sheet has more than ${MAX_SHEET_ROWS} rows. Upload one batch at a time.` };
  }

  const column = Object.fromEntries(
    header.map((name, index) => [name.trim().toLowerCase(), index])
  );

  for (const required of ["id", "name", "source_link", ...DAYS]) {
    if (!(required in column)) {
      return { ok: false, error: `The sheet is missing the "${required}" column.` };
    }
  }

  const cell = (row: string[], name: string) => (row[column[name]] ?? "").trim();
  const result: SheetRow[] = [];
  const warnings: string[] = [];
  let blank = 0;

  for (const row of rows) {
    if (row.every((value) => !value.trim())) continue;

    const name = cell(row, "name") || "(no name)";
    const parsed = parseWeek(Object.fromEntries(DAYS.map((day) => [day, cell(row, day)])));

    if (!parsed.ok) {
      warnings.push(`${name}: ${parsed.error}`);
      continue;
    }

    if (parsed.filledDays === 0) {
      blank += 1;
      continue;
    }

    if (!cell(row, "source_link")) {
      warnings.push(`${name}: has hours but no source_link, skipped.`);
      continue;
    }

    if (parsed.filledDays < 7) {
      warnings.push(`${name}: only ${parsed.filledDays} of 7 days filled. Write "closed" for closed days.`);
      continue;
    }

    const id = cell(row, "id");

    if (!UUID_PATTERN.test(id)) {
      warnings.push(`${name}: the id "${id}" isn't a Venture place id, skipped.`);
      continue;
    }

    result.push({ id, name, hours: parsed.hours });
  }

  return { ok: true, rows: result, blank, warnings };
}

function describeDay(day: DayHours | undefined): string {
  if (!day) return "?";
  if ("closed" in day) return "closed";
  return [day].flat().map((period) => `${period.open}–${period.close}`).join(", ");
}

// "Mon 11:00–22:00 · Sat closed": Monday plus any day that differs from it.
export function summarizeHours(hours: WeeklyHours): string {
  const monday = describeDay(hours.monday);
  const parts = [`Mon ${monday}`];

  for (const day of DAYS.slice(1)) {
    const text = describeDay(hours[day]);
    if (text !== monday) parts.push(`${day[0].toUpperCase()}${day.slice(1, 3)} ${text}`);
  }

  return parts.length === 1 ? `Every day ${monday}` : parts.join(" · ");
}

// Compares the sheet with what's saved. Only places with no hours yet get
// filled, so hours someone already entered are never overwritten.
export function planHoursUpload(
  sheet: { rows: SheetRow[]; blank: number; warnings: string[] },
  saved: Map<string, { name: string; weeklyHours: unknown }>
): HoursPlan {
  const warnings = [...sheet.warnings];
  const apply: HoursPlanItem[] = [];
  const seen = new Set<string>();

  for (const row of sheet.rows) {
    const place = saved.get(row.id);

    if (seen.has(row.id)) {
      warnings.push(`${row.name}: listed twice in the sheet, used the first row.`);
      continue;
    }
    seen.add(row.id);

    if (!place) {
      warnings.push(`${row.name}: not found in Venture, skipped.`);
    } else if (!isEmptyHours(place.weeklyHours)) {
      warnings.push(`${place.name}: already has hours, left alone.`);
    } else {
      apply.push({ ...row, name: place.name, summary: summarizeHours(row.hours) });
    }
  }

  return { apply, blank: sheet.blank, warnings };
}
