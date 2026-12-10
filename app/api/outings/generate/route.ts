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
  parseOutingDraft,
  type OutingDraft,
  type StopKind,
  type StopMix
} from "@/lib/outings/outing-draft";

import {
  getBudgetLimit
} from "@/lib/outings/constraints";

import {
  parseClockTime,
  parseDurationHours
} from "@/lib/outings/scheduling";

import {
  formatMinutes,
  getListingKey,
  getListingText,
  normalize
} from "@/lib/outings/listing-match";

import {
  createCandidate,
  getStopReason,
  type Candidate
} from "@/lib/outings/outing-scoring";

import {
  buildRequestedSlots,
  countSequence
} from "@/lib/outings/stop-sequence";

import {
  buildPlanForSlots,
  type ProposedStop
} from "@/lib/outings/stop-planner";

import type {
  Listing
} from "@/lib/types";

const RECOMMENDATION_VERSION =
  "route-score-v1";

type GenerateOutingRequest =
  OutingDraft;

type PlannedStop = {
  order: number;
  kind: StopKind;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  travelFromPreviousMinutes:
    | number
    | null;
  estimatedCostCad:
    | number
    | null;
  reason: string;
  listing: Listing;
};


function getPlanTitle(
  draft: GenerateOutingRequest,
  stops: ProposedStop[]
): string {
  if (
    draft.buildMethod ===
      "anchor" &&
    draft.anchorListingName
  ) {
    return `${draft.outingTypeTitle} around ${draft.anchorListingName}`;
  }

  const neighbourhoods =
    Array.from(
      new Set(
        stops.map(
          (stop) =>
            stop.candidate
              .listing
              .neighbourhood
        )
      )
    ).filter(Boolean);

  if (
    neighbourhoods.length === 1
  ) {
    return `${draft.outingTypeTitle} in ${neighbourhoods[0]}`;
  }

  return `${draft.outingTypeTitle} in Winnipeg`;
}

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

  const allListings = [
    ...events,
    ...places
  ];

  const candidates =
    allListings
      .map(
        (listing) =>
          createCandidate(
            listing,
            draft,
            windowStart,
            windowEnd
          )
      )
      .filter(
        (
          candidate
        ): candidate is Candidate =>
          candidate !== null
      )
      .sort(
        (first, second) =>
          second.score -
          first.score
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

  const stops:
    PlannedStop[] =
      proposedStops.map(
        (stop, index) => ({
          order:
            index + 1,
          kind:
            stop.candidate.kind,
          startTime:
            formatMinutes(
              stop.start
            ),
          endTime:
            formatMinutes(
              stop.end
            ),
          durationMinutes:
            stop.end -
            stop.start,
          travelFromPreviousMinutes:
            stop.travelFromPreviousMinutes,
          estimatedCostCad:
            stop.candidate
              .estimatedCostCad,
          reason:
            getStopReason(
              stop.candidate,
              draft
            ),
          listing:
            stop.candidate
              .listing
        })
      );

  const estimatedCosts =
    stops
      .map(
        (stop) =>
          stop.estimatedCostCad
      )
      .filter(
        (
          value
        ): value is number =>
          value !== null
      );

  const estimatedTotalCad =
    estimatedCosts.length > 0
      ? estimatedCosts.reduce(
          (
            total,
            value
          ) =>
            total + value,
          0
        )
      : null;

  const warnings:
    string[] = [];

  if (
    stops.length === 0
  ) {
    warnings.push(
      "No verified listings matched the selected date, time, hours, categories, and preferences."
    );
  }

  const requestedSequence =
    requestedSlots.map(
      (slot) =>
        slot.kind
    );

  const requestedMix =
    countSequence(
      requestedSequence
    );

  const actualMix =
    countSequence(
      stops.map(
        (stop) =>
          stop.kind
      )
    );

  const categoryLabels:
    Array<{
      key: keyof StopMix;
      label: string;
    }> = [
      {
        key: "food",
        label: "food"
      },
      {
        key: "events",
        label: "event"
      },
      {
        key: "drinks",
        label: "drinks"
      }
    ];

  for (
    const category
    of categoryLabels
  ) {
    if (
      actualMix[category.key] <
      requestedMix[category.key]
    ) {
      warnings.push(
        `Venture found ${actualMix[category.key]} of ${requestedMix[category.key]} requested ${category.label} ${
          requestedMix[category.key] === 1
            ? "stop"
            : "stops"
        } inside the verified time and travel window.`
      );
    }
  }

  if (
    stops.some(
      (stop) =>
        stop.estimatedCostCad ===
        null
    )
  ) {
    warnings.push(
      "At least one listing does not have a confirmed numeric price, so the total is incomplete."
    );
  }

  const combinedStopText =
    stops
      .map(
        (stop) =>
          getListingText(
            stop.listing
          )
      )
      .join(" ");

  const missingMustIncludeTerms =
    draft.mustIncludeTerms.filter(
      (term) =>
        !combinedStopText.includes(
          normalize(term)
        )
    );

  if (
    missingMustIncludeTerms.length >
    0
  ) {
    warnings.push(
      `Venture could not confidently include: ${missingMustIncludeTerms.join(", ")}.`
    );
  }

  const requestedStopCount =
    requestedSlots.length;

  const actualStopCount =
    stops.length;

  const missingStopCount =
    Math.max(
      0,
      requestedStopCount -
        actualStopCount
    );

  const planStatus:
    | "complete"
    | "partial"
    | "empty" =
      actualStopCount === 0
        ? "empty"
        : missingStopCount > 0
          ? "partial"
          : "complete";

  if (
    draft.discoveryPreference === "new-only" &&
    planStatus === "partial"
  ) {
    warnings.push(
      `Only ${actualStopCount} new ${
        actualStopCount === 1 ? "match fits" : "matches fit"
      } this route. Broaden the area, time, or allow one familiar stop for more options.`
    );
  }

  if (planStatus === "partial") {
    warnings.unshift(
      `Venture built ${actualStopCount} of ${requestedStopCount} requested ${
        requestedStopCount === 1
          ? "stop"
          : "stops"
      }. Widen the area, travel limit, time window, or budget to complete the route.`
    );
  }

  const categoryDiversity =
    new Set(
      stops.map(
        (stop) =>
          stop.listing.category
      )
    ).size;

  const neighbourhoodDiversity =
    new Set(
      stops
        .map(
          (stop) =>
            stop.listing.neighbourhood
        )
        .filter(Boolean)
    ).size;

  const stopKindDiversity =
    new Set(
      stops.map(
        (stop) =>
          stop.kind
      )
    ).size;

  await recordServerBetaEvent({
    request,
    eventName: "outing_generated",
    pagePath: "/build-outing/results",
    properties: {
      planStatus,
      planningMode: draft.planningMode,
      buildMethod: draft.buildMethod,
      transportation: draft.transportation,
      partySize: draft.partySize,
      requestedStopCount,
      actualStopCount,
      missingStopCount,
      candidateCount: candidates.length,
      categoryDiversity,
      neighbourhoodDiversity,
      stopKindDiversity,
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
    requestedMix,
    actualMix,
    requestedStopCount,
    actualStopCount,
    missingStopCount,
    planStatus,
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
    estimatedTotalCad,
    estimatedGroupTotalCad:
      estimatedTotalCad ===
      null
        ? null
        : estimatedTotalCad *
          draft.partySize,
    stops,
    warnings:
      Array.from(
        new Set(warnings)
      ),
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
