import {
  estimateTravelMinutes,
  getStraightLineKm
} from "./travel-estimate.ts";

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

export function getDistanceKm(
  first: Coordinates,
  second: Coordinates
): number | null {
  return getStraightLineKm(first, second);
}

export function getTravelMinutes(
  first: Coordinates,
  second: Coordinates,
  transportation: string
): number {
  return estimateTravelMinutes(first, second, transportation);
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
