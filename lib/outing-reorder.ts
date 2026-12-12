import {
  estimateTravelMinutes
} from "./outings/travel-estimate.ts";

import type {
  GeneratedOutingPlan,
  GeneratedOutingStop
} from "@/lib/saved-outings";

const MANUAL_ORDER_WARNING =
  "You changed the stop order. Venture recalculated the route timing and travel; confirm live event and venue hours before heading out.";

function getStopKey(
  stop: GeneratedOutingStop
): string {
  return `${stop.listing.type}-${stop.listing.id}`;
}

function getTravelMinutes(
  first: GeneratedOutingStop["listing"],
  second: GeneratedOutingStop["listing"],
  transportation: string
): number {
  return estimateTravelMinutes(first, second, transportation);
}

function parseClock(value: string): number | null {
  const trimmed = value.trim();

  const twentyFourHourMatch = trimmed.match(
    /^(\d{1,2}):(\d{2})$/
  );

  if (twentyFourHourMatch) {
    const hours = Number(twentyFourHourMatch[1]);
    const minutes = Number(twentyFourHourMatch[2]);

    if (
      hours >= 0 &&
      hours <= 23 &&
      minutes >= 0 &&
      minutes <= 59
    ) {
      return hours * 60 + minutes;
    }
  }

  const twelveHourMatch = trimmed.match(
    /^(\d{1,2})(?::(\d{2}))?\s*([ap]m)$/i
  );

  if (!twelveHourMatch) {
    return null;
  }

  let hours = Number(twelveHourMatch[1]);
  const minutes = Number(twelveHourMatch[2] ?? "0");
  const period = twelveHourMatch[3].toLowerCase();

  if (
    hours < 1 ||
    hours > 12 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return null;
  }

  if (hours === 12) {
    hours = 0;
  }

  if (period === "pm") {
    hours += 12;
  }

  return hours * 60 + minutes;
}

function formatClock(value: number): string {
  const minutesInDay = 24 * 60;
  const normalized =
    ((value % minutesInDay) + minutesInDay) %
    minutesInDay;
  const hours = Math.floor(normalized / 60);
  const minutes = normalized % 60;

  return `${String(hours).padStart(2, "0")}:${String(
    minutes
  ).padStart(2, "0")}`;
}

function getFallbackDuration(
  stop: GeneratedOutingStop
): number {
  const start = parseClock(stop.startTime);
  const end = parseClock(stop.endTime);

  if (
    start !== null &&
    end !== null
  ) {
    const difference =
      end >= start
        ? end - start
        : end + 24 * 60 - start;

    if (difference > 0) {
      return difference;
    }
  }

  return 60;
}

export function getOutingStopKey(
  stop: GeneratedOutingStop
): string {
  return getStopKey(stop);
}

export function reorderOutingPlan(
  plan: GeneratedOutingPlan,
  sourceKey: string,
  targetKey: string
): GeneratedOutingPlan {
  if (sourceKey === targetKey) {
    return plan;
  }

  const sourceIndex = plan.stops.findIndex(
    (stop) => getStopKey(stop) === sourceKey
  );
  const targetIndex = plan.stops.findIndex(
    (stop) => getStopKey(stop) === targetKey
  );

  if (
    sourceIndex < 0 ||
    targetIndex < 0
  ) {
    return plan;
  }

  const reorderedStops = [...plan.stops];
  const [movedStop] = reorderedStops.splice(
    sourceIndex,
    1
  );
  reorderedStops.splice(targetIndex, 0, movedStop);

  const firstStart =
    parseClock(plan.requestedStartTime) ??
    parseClock(reorderedStops[0]?.startTime ?? "") ??
    18 * 60;

  let previousEnd = firstStart;

  const recalculatedStops = reorderedStops.map(
    (stop, index) => {
      const travelMinutes =
        index === 0
          ? null
          : getTravelMinutes(
              reorderedStops[index - 1].listing,
              stop.listing,
              plan.transportation
            );

      const start =
        index === 0
          ? firstStart
          : previousEnd + (travelMinutes ?? 0);
      const duration = Math.max(
        15,
        stop.durationMinutes ||
          getFallbackDuration(stop)
      );
      const end = start + duration;

      previousEnd = end;

      return {
        ...stop,
        order: index + 1,
        startTime: formatClock(start),
        endTime: formatClock(end),
        durationMinutes: duration,
        travelFromPreviousMinutes: travelMinutes
      };
    }
  );

  const warnings = Array.from(
    new Set([
      ...plan.warnings.filter(
        (warning) => warning !== MANUAL_ORDER_WARNING
      ),
      MANUAL_ORDER_WARNING
    ])
  );

  return {
    ...plan,
    generatedAt: new Date().toISOString(),
    actualStopCount: recalculatedStops.length,
    missingStopCount: Math.max(
      0,
      (plan.requestedStopCount ??
        recalculatedStops.length) -
        recalculatedStops.length
    ),
    planStatus:
      recalculatedStops.length === 0
        ? "empty"
        : (plan.requestedStopCount ??
              recalculatedStops.length) >
            recalculatedStops.length
          ? "partial"
          : "complete",
    stops: recalculatedStops,
    warnings
  };
}
