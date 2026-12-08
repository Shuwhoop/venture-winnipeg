import type {
  Listing
} from "@/lib/types";

export const WINNIPEG_TIMEZONE =
  "America/Winnipeg";

const weekdayOrder = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday"
] as const;

export type TimeInterval = {
  start: number;
  end: number;
};

export type SchedulableCandidate = {
  intervals: TimeInterval[];
};

export function parseClockTime(
  value: string
): number | null {
  const match =
    value.match(
      /^(\d{2}):(\d{2})$/
    );

  if (!match) {
    return null;
  }

  const hour = Number(match[1]);
  const minute = Number(match[2]);

  if (
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59
  ) {
    return null;
  }

  return hour * 60 + minute;
}

export function parseDurationHours(
  value: string
): number {
  // Decimal hours ("3.5 hours") come from the builder's time window.
  const match = value.match(/\d+(?:\.\d+)?/);

  if (!match) {
    return 3;
  }

  const hours = Number(match[0]);

  if (!Number.isFinite(hours)) {
    return 3;
  }

  return Math.min(
    Math.max(hours, 2),
    6
  );
}

function getDateIndex(
  dateKey: string
): number {
  const [year, month, day] =
    dateKey
      .split("-")
      .map(Number);

  return Math.floor(
    Date.UTC(
      year,
      month - 1,
      day
    ) / 86_400_000
  );
}

function getZonedDateParts(
  date: Date,
  timezone: string
): {
  dateKey: string;
  minutes: number;
} {
  const parts =
    new Intl.DateTimeFormat(
      "en-CA",
      {
        timeZone: timezone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23"
      }
    ).formatToParts(date);

  const year =
    parts.find(
      (part) =>
        part.type === "year"
    )?.value ?? "1970";

  const month =
    parts.find(
      (part) =>
        part.type === "month"
    )?.value ?? "01";

  const day =
    parts.find(
      (part) =>
        part.type === "day"
    )?.value ?? "01";

  const hour = Number(
    parts.find(
      (part) =>
        part.type === "hour"
    )?.value ?? 0
  );

  const minute = Number(
    parts.find(
      (part) =>
        part.type === "minute"
    )?.value ?? 0
  );

  return {
    dateKey:
      `${year}-${month}-${day}`,
    minutes:
      hour * 60 + minute
  };
}

function getRelativeMinutes(
  dateValue: string,
  targetDate: string,
  timezone: string
): number {
  const zoned =
    getZonedDateParts(
      new Date(dateValue),
      timezone
    );

  const dayDifference =
    getDateIndex(zoned.dateKey) -
    getDateIndex(targetDate);

  return (
    dayDifference * 1440 +
    zoned.minutes
  );
}

function normalizeWeeklyHours(
  value: unknown
): Record<string, unknown> | null {
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);

      if (
        parsed &&
        typeof parsed === "object" &&
        !Array.isArray(parsed)
      ) {
        return parsed as Record<
          string,
          unknown
        >;
      }
    } catch {
      return null;
    }
  }

  if (
    value &&
    typeof value === "object" &&
    !Array.isArray(value)
  ) {
    return value as Record<
      string,
      unknown
    >;
  }

  return null;
}
function parseHoursValue(
  value: unknown
): {
  recognized: boolean;
  intervals: {
    open: number;
    close: number;
  }[];
} {
  if (Array.isArray(value)) {
    const parsedItems =
      value.map(parseHoursValue);

    return {
      recognized:
        parsedItems.length === 0 ||
        parsedItems.some(
          (item) =>
            item.recognized
        ),
      intervals:
        parsedItems.flatMap(
          (item) =>
            item.intervals
        )
    };
  }

  if (
    !value ||
    typeof value !== "object"
  ) {
    return {
      recognized: false,
      intervals: []
    };
  }

  const record =
    value as Record<
      string,
      unknown
    >;

  if (record.closed === true) {
    return {
      recognized: true,
      intervals: []
    };
  }

  if (
    typeof record.open !== "string" ||
    typeof record.close !== "string"
  ) {
    return {
      recognized: false,
      intervals: []
    };
  }

  const open =
    parseClockTime(record.open);

  const close =
    record.close === "24:00"
      ? 1440
      : parseClockTime(
          record.close
        );

  if (
    open === null ||
    close === null
  ) {
    return {
      recognized: false,
      intervals: []
    };
  }

  return {
    recognized: true,
    intervals: [
      {
        open,
        close
      }
    ]
  };
}

function getWeekday(
  dateKey: string
): string {
  const [year, month, day] =
    dateKey
      .split("-")
      .map(Number);

  const date =
    new Date(
      Date.UTC(
        year,
        month - 1,
        day,
        12
      )
    );

  return weekdayOrder[
    date.getUTCDay()
  ];
}

function getPreviousWeekday(
  weekday: string
): string {
  const index =
    weekdayOrder.indexOf(
      weekday as
        (typeof weekdayOrder)[number]
    );

  if (index < 0) {
    return "sunday";
  }

  return weekdayOrder[
    (index - 1 + 7) % 7
  ];
}

export function getPlaceIntervals(
  listing: Listing,
  targetDate: string
): TimeInterval[] {
  const weeklyHours =
    normalizeWeeklyHours(
      listing.weeklyHours
    );

  if (!weeklyHours) {
    return [];
  }

  const weekday =
    getWeekday(targetDate);

  const previousWeekday =
    getPreviousWeekday(weekday);

  const currentDay =
    parseHoursValue(
      weeklyHours[weekday]
    );

  const previousDay =
    parseHoursValue(
      weeklyHours[
        previousWeekday
      ]
    );

  const intervals:
    TimeInterval[] = [];

  for (const interval of currentDay.intervals) {
    if (interval.close > interval.open) {
      intervals.push({
        start: interval.open,
        end: interval.close
      });
    } else {
      intervals.push({
        start: interval.open,
        end: interval.close + 1440
      });
    }
  }

  for (const interval of previousDay.intervals) {
    if (interval.close <= interval.open) {
      intervals.push({
        start: interval.open - 1440,
        end: interval.close
      });
    }
  }

  return intervals;
}

export function getEventIntervals(
  listing: Listing,
  targetDate: string
): {
  intervals: TimeInterval[];
  fixedStart: number;
} | null {
  if (!listing.startAt) {
    return null;
  }

  const timezone =
    listing.timezone ||
    WINNIPEG_TIMEZONE;

  const start =
    getRelativeMinutes(
      listing.startAt,
      targetDate,
      timezone
    );

  const end =
    listing.endAt
      ? getRelativeMinutes(
          listing.endAt,
          targetDate,
          timezone
        )
      : start + 120;

  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    end <= start
  ) {
    return null;
  }

  return {
    intervals: [
      {
        start,
        end
      }
    ],
    fixedStart: start
  };
}

export function intersectsWindow(
  interval: TimeInterval,
  windowStart: number,
  windowEnd: number
): boolean {
  return (
    interval.end > windowStart &&
    interval.start < windowEnd
  );
}

export function isAvailableForSlot(
  candidate: SchedulableCandidate,
  start: number,
  duration: number
): boolean {
  const end = start + duration;

  return candidate.intervals.some(
    (interval) =>
      start >= interval.start &&
      end <= interval.end
  );
}

export function getEarliestAvailableStart(
  candidate: SchedulableCandidate,
  earliestStart: number,
  duration: number,
  windowEnd: number
): number | null {
  for (const interval of candidate.intervals) {
    const start =
      Math.max(
        earliestStart,
        interval.start
      );

    if (
      start + duration <= interval.end &&
      start + duration <= windowEnd
    ) {
      return start;
    }
  }

  return null;
}

export function getLatestAvailableStart(
  candidate: SchedulableCandidate,
  latestEnd: number,
  duration: number,
  windowStart: number
): number | null {
  for (
    const interval
    of [...candidate.intervals]
      .sort(
        (first, second) =>
          second.end - first.end
      )
  ) {
    const end =
      Math.min(
        latestEnd,
        interval.end
      );

    const start = end - duration;

    if (
      start >= interval.start &&
      start >= windowStart
    ) {
      return start;
    }
  }

  return null;
}
