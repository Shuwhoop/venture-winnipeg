// Turns a human-filled hours spreadsheet into Venture's weekly_hours JSON.
// Pure (no runtime imports) so tests and scripts can load it directly.
//
// Each day cell accepts:
//   11:30-22:00                one opening period
//   11:30-14:00, 17:00-21:00   lunch and dinner
//   11am-2am / 7:30 am - 9 pm  12-hour times; a close before the open means after midnight
//   closed                     closed all day
//   (blank)                    unknown for that day

export const DAYS = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday"
] as const;

export type Day = (typeof DAYS)[number];

export type Period = { open: string; close: string };

export type DayHours = Period | Period[] | { closed: true };

export type ParsedHours =
  | { ok: true; hours: Partial<Record<Day, DayHours>>; filledDays: number }
  | { ok: false; error: string };

const TIME = /^(\d{1,2})(?::?(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?$/i;

/** "7", "7:30", "1930", "7pm", "12 am", "noon", "midnight" → "HH:MM" */
export function parseTime(raw: string): string | null {
  const text = raw.trim().toLowerCase().replace(/\s+/g, " ");

  if (text === "noon") return "12:00";
  if (text === "midnight") return "00:00";

  const match = text.replace(" ", "").match(TIME);

  if (!match) return null;

  let hour = Number(match[1]);
  const minute = match[2] ? Number(match[2]) : 0;
  const meridiem = match[3]?.replace(/\./g, "");

  if (minute > 59) return null;

  if (meridiem) {
    if (hour < 1 || hour > 12) return null;
    if (meridiem === "pm" && hour !== 12) hour += 12;
    if (meridiem === "am" && hour === 12) hour = 0;
  } else if (hour > 24) {
    return null;
  }

  if (hour === 24) hour = 0;

  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

export function parseDayCell(cell: string): DayHours | null | { error: string } {
  const text = cell.trim().toLowerCase();

  if (text === "") return null;

  if (["closed", "close", "x", "-", "—", "no"].includes(text)) {
    return { closed: true };
  }

  if (["24h", "24 hours", "open 24 hours", "24/7"].includes(text)) {
    return { open: "00:00", close: "23:59" };
  }

  const periods: Period[] = [];

  for (const part of text.split(/[,;&]|\band\b/).map((piece) => piece.trim()).filter(Boolean)) {
    const range = part.split(/\s*(?:-|–|—|to)\s*/);

    if (range.length !== 2) {
      return { error: `"${cell.trim()}" should look like 11:30-22:00` };
    }

    const open = parseTime(range[0]);
    const close = parseTime(range[1]);

    if (!open || !close) {
      return { error: `"${part}" has a time Venture can't read` };
    }

    if (open === close) {
      return { error: `"${part}" opens and closes at the same time` };
    }

    periods.push({ open, close });
  }

  if (periods.length === 0) {
    return { error: `"${cell.trim()}" is empty` };
  }

  return periods.length === 1 ? periods[0] : periods;
}

/** Reads the seven day cells of one row. */
export function parseWeek(cells: Partial<Record<Day, string>>): ParsedHours {
  const hours: Partial<Record<Day, DayHours>> = {};
  let filledDays = 0;

  for (const day of DAYS) {
    const parsed = parseDayCell(cells[day] ?? "");

    if (parsed === null) continue;

    if ("error" in parsed) {
      return { ok: false, error: `${day[0].toUpperCase()}${day.slice(1)}: ${parsed.error}` };
    }

    hours[day] = parsed;
    filledDays += 1;
  }

  return { ok: true, hours, filledDays };
}
