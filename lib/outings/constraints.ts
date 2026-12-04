import type {
  BudgetPreference
} from "@/lib/profile-preferences";

import type {
  Listing
} from "@/lib/types";

type Coordinates = Pick<
  Listing,
  "latitude" | "longitude"
>;

export function getEstimatedCost(
  listing: Listing
): number | null {
  if (listing.type === "event") {
    if (
      listing.maximumPriceCad !== undefined &&
      listing.maximumPriceCad !== null
    ) {
      return listing.maximumPriceCad;
    }

    if (
      listing.minimumPriceCad !== undefined &&
      listing.minimumPriceCad !== null
    ) {
      return listing.minimumPriceCad;
    }

    if (
      listing.price
        .toLowerCase()
        .includes("free")
    ) {
      return 0;
    }

    return null;
  }

  switch (listing.priceLevel) {
    case 1:
      return 15;
    case 2:
      return 30;
    case 3:
      return 60;
    case 4:
      return 100;
    default:
      return null;
  }
}

export function getBudgetLimit(
  budget: BudgetPreference
): number | null {
  switch (budget) {
    case "free":
      return 0;
    case "under-40":
      return 40;
    case "under-80":
      return 80;
    default:
      return null;
  }
}

export function isWithinBudget(
  currentCost: number,
  estimatedCostCad: number | null,
  budgetLimit: number | null
): boolean {
  if (
    budgetLimit === null ||
    estimatedCostCad === null
  ) {
    return true;
  }

  return (
    currentCost + estimatedCostCad <=
    budgetLimit
  );
}

function toRadians(
  value: number
): number {
  return value * Math.PI / 180;
}

export function getDistanceKm(
  first: Coordinates,
  second: Coordinates
): number | null {
  if (
    first.latitude === undefined ||
    first.longitude === undefined ||
    second.latitude === undefined ||
    second.longitude === undefined
  ) {
    return null;
  }

  const earthRadiusKm = 6371;

  const latitudeDifference =
    toRadians(
      second.latitude -
      first.latitude
    );

  const longitudeDifference =
    toRadians(
      second.longitude -
      first.longitude
    );

  const firstLatitude =
    toRadians(first.latitude);

  const secondLatitude =
    toRadians(second.latitude);

  const calculation =
    Math.sin(
      latitudeDifference / 2
    ) ** 2 +
    Math.cos(firstLatitude) *
      Math.cos(secondLatitude) *
      Math.sin(
        longitudeDifference / 2
      ) ** 2;

  const angle =
    2 *
    Math.atan2(
      Math.sqrt(calculation),
      Math.sqrt(1 - calculation)
    );

  return earthRadiusKm * angle;
}

export function getTravelMinutes(
  first: Coordinates,
  second: Coordinates,
  transportation: string
): number {
  const distance =
    getDistanceKm(first, second);

  if (distance === null) {
    return 20;
  }

  const normalizedMode =
    transportation
      .trim()
      .toLowerCase();

  let speedKmPerHour = 18;
  let fixedBuffer = 8;

  if (normalizedMode === "walking") {
    speedKmPerHour = 4.5;
    fixedBuffer = 3;
  }

  if (
    normalizedMode === "driving" ||
    normalizedMode === "rideshare"
  ) {
    speedKmPerHour = 30;
    fixedBuffer = 8;
  }

  return Math.max(
    5,
    Math.ceil(
      distance /
        speedKmPerHour *
        60 +
        fixedBuffer
    )
  );
}

export function fitsTransportation(
  first: Coordinates,
  second: Coordinates,
  transportation: string,
  maxTravelMinutes: number
): boolean {
  if (
    getTravelMinutes(
      first,
      second,
      transportation
    ) > maxTravelMinutes
  ) {
    return false;
  }

  const distance =
    getDistanceKm(first, second);

  if (distance === null) {
    return true;
  }

  const mode =
    transportation
      .trim()
      .toLowerCase();

  if (mode === "walking") {
    return distance <= 3;
  }

  if (mode === "transit") {
    return distance <= 15;
  }

  return distance <= 30;
}
