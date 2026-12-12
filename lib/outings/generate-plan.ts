/*
 * Building an outing from a checked draft and the published listings:
 * work out the time window, rank candidates, check the chosen starting
 * point, pick stops, and shape the plan the results page shows.
 * Moved unchanged from app/api/outings/generate/route.ts, which now only
 * reads the request, loads listings and records the beta event.
 */
import type {
  OutingDraft
} from "@/lib/outings/outing-draft";
import type {
  Listing
} from "@/lib/types";

import {
  getBudgetLimit
} from "./constraints.ts";
import {
  getListingKey
} from "./listing-match.ts";
import {
  rankCandidates
} from "./outing-scoring.ts";
import {
  getPlanTitle,
  summarizePlan,
  toPlannedStops,
  type PlanSummary
} from "./plan-summary.ts";
import {
  parseClockTime,
  parseDurationHours
} from "./scheduling.ts";
import {
  buildRequestedSlots
} from "./stop-sequence.ts";
import {
  buildPlanForSlots
} from "./stop-planner.ts";

export const RECOMMENDATION_VERSION =
  "route-score-v1";

export type GeneratePlanFailure = {
  ok: false;
  status: 400 | 409;
  error: string;
};

export function generateOutingPlan(
  draft: OutingDraft,
  listings: Listing[]
) {
  const startMinutes =
    parseClockTime(draft.startTime);

  if (startMinutes === null) {
    return {
      ok: false,
      status: 400,
      error: "The selected start time is invalid."
    } satisfies GeneratePlanFailure;
  }

  const windowStart = startMinutes;
  const windowEnd =
    startMinutes +
    parseDurationHours(draft.duration) * 60;

  const candidates = rankCandidates(
    listings,
    draft,
    windowStart,
    windowEnd
  );

  const anchorCandidate =
    draft.anchorListingKey
      ? candidates.find(
          (candidate) =>
            getListingKey(candidate.listing) ===
            draft.anchorListingKey
        ) ?? null
      : null;

  if (
    draft.buildMethod === "anchor" &&
    !anchorCandidate
  ) {
    return {
      ok: false,
      status: 409,
      error:
        "Your chosen starting point is not available inside this date and time window. Change the time, length, or starting listing."
    } satisfies GeneratePlanFailure;
  }

  const requestedSlots = buildRequestedSlots(
    draft,
    candidates,
    anchorCandidate
      ? {
          kind: anchorCandidate.kind,
          listingKey: getListingKey(
            anchorCandidate.listing
          )
        }
      : null
  );

  const proposedStops = buildPlanForSlots(
    requestedSlots,
    candidates,
    draft,
    windowStart,
    windowEnd,
    getBudgetLimit(draft.budget)
  );

  if (
    draft.anchorListingKey &&
    !proposedStops.some(
      (stop) =>
        getListingKey(stop.candidate.listing) ===
        draft.anchorListingKey
    )
  ) {
    return {
      ok: false,
      status: 409,
      error:
        "Venture could not safely connect the chosen starting point to the requested stops inside this time and travel window."
    } satisfies GeneratePlanFailure;
  }

  const stops = toPlannedStops(
    proposedStops,
    draft
  );

  const summary: PlanSummary = summarizePlan(
    stops,
    requestedSlots,
    draft
  );

  const plan = {
    planId: crypto.randomUUID(),
    generatedAt: new Date().toISOString(),
    recommendationVersion: RECOMMENDATION_VERSION,
    title: getPlanTitle(draft, proposedStops),
    date: draft.date,
    requestedStartTime: draft.startTime,
    requestedDuration: draft.duration,
    transportation: draft.transportation,
    alcoholFree: draft.alcoholFree,
    planningMode: draft.planningMode,
    buildMethod: draft.buildMethod,
    discoveryPreference: draft.discoveryPreference,
    partySize: draft.partySize,
    maxTravelMinutes: draft.maxTravelMinutes,
    mustIncludeTerms: draft.mustIncludeTerms,
    avoidTerms: draft.avoidTerms,
    requestedMix: summary.requestedMix,
    actualMix: summary.actualMix,
    requestedStopCount: summary.requestedStopCount,
    actualStopCount: summary.actualStopCount,
    missingStopCount: summary.missingStopCount,
    planStatus: summary.planStatus,
    anchorListingKey: draft.anchorListingKey,
    anchorListingName: draft.anchorListingName,
    soloVibe: draft.soloVibe,
    soloPace: draft.soloPace,
    groupVibe: draft.groupVibe,
    groupPriority: draft.groupPriority,
    estimatedTotalCad: summary.estimatedTotalCad,
    estimatedGroupTotalCad:
      summary.estimatedTotalCad === null
        ? null
        : summary.estimatedTotalCad *
          draft.partySize,
    stops,
    warnings: summary.warnings,
    candidateCount: candidates.length
  };

  return {
    ok: true as const,
    plan,
    summary
  };
}
