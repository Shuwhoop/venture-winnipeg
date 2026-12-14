// Travel-time estimates between two stops, without a routing service.
//
// Straight-line distance is stretched to allow for real streets, then
// each way of getting around adds its own fixed time (walking to a bus
// stop and waiting, parking, waiting for a pickup, locking a bike).
// If walking would be quicker, we assume people walk.

export type TravelPoint = {
  latitude?: number | null;
  longitude?: number | null;
};

export type TravelMode = "walking" | "transit" | "bike" | "driving" | "rideshare";

// Streets don't run in straight lines (rivers, rail yards, the skewed
// Downtown grid). 1.3 is a common city-wide ratio of street to straight-line distance.
export const STREET_DETOUR_FACTOR = 1.3;

// Used when a stop has no map location.
export const UNKNOWN_TRAVEL_MINUTES = 20;

const MINIMUM_MINUTES = 3;

type ModeSettings = {
  speedKmPerHour: number;
  fixedMinutes: number;
};

const MODE_SETTINGS: Record<TravelMode, ModeSettings> = {
  // About 4.8 km/h, plus a couple of minutes for lights and crossings.
  walking: { speedKmPerHour: 4.8, fixedMinutes: 2 },
  // Walk to and from stops (~6 min) plus an average wait (~8 min).
  transit: { speedKmPerHour: 18, fixedMinutes: 14 },
  // Unlocking and locking up.
  bike: { speedKmPerHour: 15, fixedMinutes: 4 },
  // City driving speed, plus finding parking and walking from it.
  driving: { speedKmPerHour: 30, fixedMinutes: 7 },
  // City driving speed, plus waiting for the pickup.
  rideshare: { speedKmPerHour: 30, fixedMinutes: 6 }
};

export function getTravelMode(transportation: string): TravelMode {
  const mode = transportation.trim().toLowerCase();

  if (mode.includes("walk")) return "walking";
  if (mode.includes("bik") || mode.includes("cycl")) return "bike";
  if (mode.includes("ride") || mode.includes("taxi")) return "rideshare";
  if (mode.includes("driv") || mode === "car") return "driving";
  return "transit";
}

export function getStraightLineKm(
  first: TravelPoint,
  second: TravelPoint
): number | null {
  if (
    typeof first.latitude !== "number" ||
    typeof first.longitude !== "number" ||
    typeof second.latitude !== "number" ||
    typeof second.longitude !== "number"
  ) {
    return null;
  }

  const toRadians = (value: number) => value * Math.PI / 180;
  const latitudeDifference = toRadians(second.latitude - first.latitude);
  const longitudeDifference = toRadians(second.longitude - first.longitude);
  const calculation =
    Math.sin(latitudeDifference / 2) ** 2 +
    Math.cos(toRadians(first.latitude)) *
      Math.cos(toRadians(second.latitude)) *
      Math.sin(longitudeDifference / 2) ** 2;

  return 6371 * 2 * Math.atan2(Math.sqrt(calculation), Math.sqrt(1 - calculation));
}

function minutesFor(mode: TravelMode, streetKm: number): number {
  const { speedKmPerHour, fixedMinutes } = MODE_SETTINGS[mode];
  return streetKm / speedKmPerHour * 60 + fixedMinutes;
}

export function estimateTravelMinutesForDistance(
  straightLineKm: number,
  transportation: string
): number {
  const mode = getTravelMode(transportation);
  const streetKm = Math.max(0, straightLineKm) * STREET_DETOUR_FACTOR;
  const walking = minutesFor("walking", streetKm);
  const chosen = mode === "walking"
    ? walking
    : Math.min(minutesFor(mode, streetKm), walking);

  return Math.max(MINIMUM_MINUTES, Math.ceil(chosen));
}

export function estimateTravelMinutes(
  first: TravelPoint,
  second: TravelPoint,
  transportation: string
): number {
  const distance = getStraightLineKm(first, second);

  if (distance === null) {
    return UNKNOWN_TRAVEL_MINUTES;
  }

  return estimateTravelMinutesForDistance(distance, transportation);
}

// "Near me": minutes from where the person started to a stop, or null
// when there is no start point or the stop has no map location (so the
// page never shows a guess).
export function getMinutesFromStartPoint(
  startPoint: TravelPoint | null | undefined,
  stop: TravelPoint,
  transportation: string
): number | null {
  if (!startPoint || getStraightLineKm(startPoint, stop) === null) {
    return null;
  }

  return estimateTravelMinutes(startPoint, stop, transportation);
}

// After a stop is added or removed: number the stops 1, 2, 3… in their
// current order and redo the travel time from each stop to the next.
// The first stop has no travel (null).
export function renumberWithTravel<T extends { listing: TravelPoint }>(
  stops: readonly T[],
  transportation: string
): Array<T & { order: number; travelFromPreviousMinutes: number | null }> {
  return stops.map((stop, index) => ({
    ...stop,
    order: index + 1,
    travelFromPreviousMinutes:
      index === 0
        ? null
        : estimateTravelMinutes(stops[index - 1].listing, stop.listing, transportation)
  }));
}
