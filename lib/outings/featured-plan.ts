/*
 * Turns a featured outing's fixed stops into a plan the results page can
 * show, save and share, without the generator picking anything. Times:
 * the first event keeps its real start, stops before it are fitted backward
 * and stops after it forward; with no event the plan starts when a
 * ready-made plan would (6 p.m. tonight or soon after). Pure, so
 * tests/featured-plan.test.mjs can load it.
 */
import type { FeaturedOutingCard } from "@/lib/featured-outing";
import type {
  GeneratedOutingPlan,
  GeneratedOutingStop
} from "@/lib/saved-outings";
import type { Listing } from "@/lib/types";

import { getReadyPlanStart } from "../ready-plans.ts";
import {
  getEstimatedCost,
  getTravelMinutes
} from "./constraints.ts";
import {
  formatMinutes,
  getListingKind
} from "./listing-match.ts";

// Where the Today card leaves the plan for /build-outing/results?featured=1.
export const FEATURED_OUTING_PLAN_KEY = "venture:featured-outing-plan:v1";

const TRANSPORTATION = "Transit";
const PARTY_SIZE = 2;
const DEFAULT_EVENT_MINUTES = 120;
const FOOD_MINUTES = 75;
const DRINKS_MINUTES = 60;

// Manitoba is permanently UTC-5.
const OFFSET_MS = 5 * 60 * 60 * 1000;

function toWinnipeg(iso: string | undefined): { date: string; minutes: number } | null {
  if (!iso) {
    return null;
  }
  const time = Date.parse(iso);
  if (Number.isNaN(time)) {
    return null;
  }
  const local = new Date(time - OFFSET_MS);
  return {
    date: local.toISOString().slice(0, 10),
    minutes: local.getUTCHours() * 60 + local.getUTCMinutes()
  };
}

function getDuration(listing: Listing): number {
  const kind = getListingKind(listing);

  if (kind === "event") {
    const start = listing.startAt ? Date.parse(listing.startAt) : NaN;
    const end = listing.endAt ? Date.parse(listing.endAt) : NaN;
    const minutes = Math.round((end - start) / 60_000);
    return Number.isFinite(minutes) && minutes > 0
      ? Math.min(Math.max(minutes, 45), 180)
      : DEFAULT_EVENT_MINUTES;
  }

  return kind === "drinks" ? DRINKS_MINUTES : FOOD_MINUTES;
}

function toTimeValue(minutes: number): string {
  const normalized = ((minutes % 1440) + 1440) % 1440;
  return `${String(Math.floor(normalized / 60)).padStart(2, "0")}:${String(normalized % 60).padStart(2, "0")}`;
}

export function getFeaturedPlanId(outingId: string, date: string): string {
  return `featured-${outingId}-${date}`;
}

export function buildFeaturedOutingPlan(
  outing: FeaturedOutingCard,
  {
    todayKey,
    nowMinutes,
    generatedAt
  }: { todayKey: string; nowMinutes: number; generatedAt: string }
): GeneratedOutingPlan {
  const listings = outing.stops.map((stop) => stop.listing);
  const durations = listings.map(getDuration);
  const travel = (from: number, to: number) =>
    getTravelMinutes(listings[from], listings[to], TRANSPORTATION);

  const starts: number[] = new Array(listings.length).fill(0);
  const anchorIndex = listings.findIndex(
    (listing) => listing.type === "event" && toWinnipeg(listing.startAt) !== null
  );

  let date: string;

  if (anchorIndex >= 0) {
    const anchor = toWinnipeg(listings[anchorIndex].startAt)!;
    date = anchor.date;
    starts[anchorIndex] = anchor.minutes;

    for (let index = anchorIndex - 1; index >= 0; index -= 1) {
      starts[index] = starts[index + 1] - travel(index, index + 1) - durations[index];
    }
  } else {
    const start = getReadyPlanStart(todayKey, nowMinutes);
    date = start.date;
    starts[0] = start.minutes;
  }

  for (let index = Math.max(anchorIndex, 0) + 1; index < listings.length; index += 1) {
    let start = starts[index - 1] + durations[index - 1] + travel(index - 1, index);
    const fixed = listings[index].type === "event" ? toWinnipeg(listings[index].startAt) : null;

    // A later event on the same day keeps its real start time.
    if (fixed && fixed.date === date && fixed.minutes > start) {
      start = fixed.minutes;
    }

    starts[index] = start;
  }

  const stops: GeneratedOutingStop[] = outing.stops.map(({ listing, note }, index) => ({
    order: index + 1,
    kind: getListingKind(listing),
    startTime: formatMinutes(starts[index]),
    endTime: formatMinutes(starts[index] + durations[index]),
    durationMinutes: durations[index],
    travelFromPreviousMinutes: index === 0 ? null : travel(index - 1, index),
    estimatedCostCad: getEstimatedCost(listing),
    reason: note ?? "Part of this week's featured outing.",
    listing
  }));

  const mix = {
    food: stops.filter((stop) => stop.kind === "food").length,
    events: stops.filter((stop) => stop.kind === "event").length,
    drinks: stops.filter((stop) => stop.kind === "drinks").length
  };
  const costs = stops
    .map((stop) => stop.estimatedCostCad)
    .filter((cost): cost is number => cost !== null);
  const estimatedTotalCad = costs.length > 0
    ? costs.reduce((total, cost) => total + cost, 0)
    : null;
  const lastIndex = stops.length - 1;
  const totalMinutes = lastIndex >= 0
    ? starts[lastIndex] + durations[lastIndex] - starts[0]
    : 0;
  const hours = Math.ceil(totalMinutes / 30) / 2;

  return {
    planId: getFeaturedPlanId(outing.id, date),
    generatedAt,
    recommendationVersion: "featured-v1",
    title: outing.title,
    date,
    requestedStartTime: toTimeValue(starts[0] ?? 18 * 60),
    requestedDuration: `${hours} ${hours === 1 ? "hour" : "hours"}`,
    transportation: TRANSPORTATION,
    alcoholFree: false,
    planningMode: "group",
    buildMethod: "mix",
    discoveryPreference: "best",
    partySize: PARTY_SIZE,
    maxTravelMinutes: 30,
    mustIncludeTerms: [],
    avoidTerms: [],
    requestedMix: mix,
    actualMix: mix,
    requestedStopCount: stops.length,
    actualStopCount: stops.length,
    missingStopCount: 0,
    planStatus: "complete",
    anchorListingKey: null,
    anchorListingName: null,
    soloVibe: null,
    soloPace: null,
    groupVibe: null,
    groupPriority: null,
    estimatedTotalCad,
    estimatedGroupTotalCad: estimatedTotalCad === null ? null : estimatedTotalCad * PARTY_SIZE,
    stops,
    warnings: stops.some((stop) => stop.estimatedCostCad === null)
      ? ["At least one listing does not have a confirmed numeric price, so the total is incomplete."]
      : [],
    candidateCount: stops.length
  };
}
