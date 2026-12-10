import { NextResponse } from "next/server";

import {
  protectMutationRequest,
  readProtectedJson,
  unexpectedApiError
} from "@/lib/api/production-protection";

import {
  validateGenerateOutingShape
} from "@/lib/api/request-validation";

import {
  recordServerBetaEvent
} from "@/lib/beta/server";

import {
  getPublishedEventListings
} from "@/lib/data/events";

import {
  getPublishedPlaceListings
} from "@/lib/data/places";

import {
  parseOutingDraft
} from "@/lib/outings/outing-draft";

import {
  getBudgetLimit
} from "@/lib/outings/constraints";

import {
  parseClockTime,
  parseDurationHours
} from "@/lib/outings/scheduling";

import {
  getListingKey
} from "@/lib/outings/listing-match";

import {
  rankCandidates
} from "@/lib/outings/outing-scoring";

import {
  buildRequestedSlots
} from "@/lib/outings/stop-sequence";

import {
  buildPlanForSlots
} from "@/lib/outings/stop-planner";

import {
  getPlanTitle,
  summarizePlan,
  toPlannedStops
} from "@/lib/outings/plan-summary";

const RECOMMENDATION_VERSION =
  "route-score-v1";

async function handleGeneratePost(
  request: Request
) {
  const bodyResult = await readProtectedJson(
    request,
    {
      maxBodyBytes: 256_000,
      invalidJsonMessage: "The outing request was not valid JSON."
    }
  );

  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const rawBody = bodyResult.value;
  const requestShape = validateGenerateOutingShape(rawBody);

  if (!requestShape.ok) {
    return NextResponse.json(
      { error: requestShape.error },
      { status: 400 }
    );
  }

  const draft =
    parseOutingDraft(rawBody);

  if (!draft) {
    return NextResponse.json(
      {
        error:
          "The outing setup is incomplete or invalid."
      },
      {
        status: 400
      }
    );
  }

  const startMinutes =
    parseClockTime(
      draft.startTime
    );

  if (
    startMinutes === null
  ) {
    return NextResponse.json(
      {
        error:
          "The selected start time is invalid."
      },
      {
        status: 400
      }
    );
  }

  const durationHours =
    parseDurationHours(
      draft.duration
    );

  const windowStart =
    startMinutes;

  const windowEnd =
    startMinutes +
    durationHours * 60;

  const [
    events,
    places
  ] = await Promise.all([
    getPublishedEventListings(
      180
    ),
    getPublishedPlaceListings(
      220
    )
  ]);

  const candidates =
    rankCandidates(
      [...events, ...places],
      draft,
      windowStart,
      windowEnd
    );

  const anchorCandidate =
    draft.anchorListingKey
      ? candidates.find(
          (candidate) =>
            getListingKey(
              candidate.listing
            ) ===
            draft.anchorListingKey
        ) ?? null
      : null;

  if (
    draft.buildMethod ===
      "anchor" &&
    !anchorCandidate
  ) {
    return NextResponse.json(
      {
        error:
          "Your chosen starting point is not available inside this date and time window. Change the time, length, or starting listing."
      },
      {
        status: 409
      }
    );
  }

  const requestedSlots =
    buildRequestedSlots(
      draft,
      candidates,
      anchorCandidate
        ? {
            kind:
              anchorCandidate.kind,
            listingKey:
              getListingKey(
                anchorCandidate.listing
              )
          }
        : null
    );

  const budgetLimit =
    getBudgetLimit(
      draft.budget
    );

  const proposedStops =
    buildPlanForSlots(
      requestedSlots,
      candidates,
      draft,
      windowStart,
      windowEnd,
      budgetLimit
    );

  if (
    draft.anchorListingKey &&
    !proposedStops.some(
      (stop) =>
        getListingKey(
          stop.candidate
            .listing
        ) ===
        draft.anchorListingKey
    )
  ) {
    return NextResponse.json(
      {
        error:
          "Venture could not safely connect the chosen starting point to the requested stops inside this time and travel window."
      },
      {
        status: 409
      }
    );
  }

  const stops =
    toPlannedStops(
      proposedStops,
      draft
    );

  const summary =
    summarizePlan(
      stops,
      requestedSlots,
      draft
    );

  await recordServerBetaEvent({
    request,
    eventName: "outing_generated",
    pagePath: "/build-outing/results",
    properties: {
      planStatus: summary.planStatus,
      planningMode: draft.planningMode,
      buildMethod: draft.buildMethod,
      transportation: draft.transportation,
      partySize: draft.partySize,
      requestedStopCount: summary.requestedStopCount,
      actualStopCount: summary.actualStopCount,
      missingStopCount: summary.missingStopCount,
      candidateCount: candidates.length,
      categoryDiversity: summary.categoryDiversity,
      neighbourhoodDiversity: summary.neighbourhoodDiversity,
      stopKindDiversity: summary.stopKindDiversity,
      recommendationVersion:
        RECOMMENDATION_VERSION,
      alcoholFree: draft.alcoholFree
    }
  });

  return NextResponse.json({
    planId:
      crypto.randomUUID(),
    generatedAt:
      new Date().toISOString(),
    recommendationVersion:
      RECOMMENDATION_VERSION,
    title:
      getPlanTitle(
        draft,
        proposedStops
      ),
    date:
      draft.date,
    requestedStartTime:
      draft.startTime,
    requestedDuration:
      draft.duration,
    transportation:
      draft.transportation,
    alcoholFree:
      draft.alcoholFree,
    planningMode:
      draft.planningMode,
    buildMethod:
      draft.buildMethod,
    discoveryPreference:
      draft.discoveryPreference,
    partySize:
      draft.partySize,
    maxTravelMinutes:
      draft.maxTravelMinutes,
    mustIncludeTerms:
      draft.mustIncludeTerms,
    avoidTerms:
      draft.avoidTerms,
    requestedMix: summary.requestedMix,
    actualMix: summary.actualMix,
    requestedStopCount: summary.requestedStopCount,
    actualStopCount: summary.actualStopCount,
    missingStopCount: summary.missingStopCount,
    planStatus: summary.planStatus,
    anchorListingKey:
      draft.anchorListingKey,
    anchorListingName:
      draft.anchorListingName,
    soloVibe:
      draft.soloVibe,
    soloPace:
      draft.soloPace,
    groupVibe:
      draft.groupVibe,
    groupPriority:
      draft.groupPriority,
    estimatedTotalCad:
      summary.estimatedTotalCad,
    estimatedGroupTotalCad:
      summary.estimatedTotalCad ===
      null
        ? null
        : summary.estimatedTotalCad *
          draft.partySize,
    stops,
    warnings:
      summary.warnings,
    candidateCount:
      candidates.length
  });
}

export async function POST(
  request: Request
) {
  const blocked = await protectMutationRequest(
    request,
    {
      scope: "outing-generate",
      limit: 18,
      windowMs: 10 * 60 * 1000,
      maxBodyBytes: 256_000,
      rateLimitMessage: "You have generated several outings quickly. Give Venture a moment before building another."
    }
  );

  if (blocked) {
    return blocked;
  }

  try {
    return await handleGeneratePost(request);
  } catch (error) {
    return unexpectedApiError(
      "outing-generate",
      request,
      error,
      "Venture could not build this outing right now. Try again in a moment."
    );
  }
}
