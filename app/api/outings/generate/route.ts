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
  getAllUpcomingEventListings
} from "@/lib/data/events";

import {
  getAllPublishedPlaceListings
} from "@/lib/data/places";
import {
  loadOutingListings,
  OUTING_LISTINGS_UNAVAILABLE
} from "@/lib/outings/outing-listings";

import {
  parseOutingDraft
} from "@/lib/outings/outing-draft";

import {
  RECOMMENDATION_VERSION,
  generateOutingPlan
} from "@/lib/outings/generate-plan";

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

  const listings =
    await loadOutingListings(
      getAllUpcomingEventListings,
      getAllPublishedPlaceListings
    );

  if (!listings) {
    return NextResponse.json(
      { error: OUTING_LISTINGS_UNAVAILABLE },
      { status: 503 }
    );
  }

  const {
    events,
    places
  } = listings;

  const result = generateOutingPlan(
    draft,
    [...events, ...places]
  );

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.status }
    );
  }

  const { plan, summary } = result;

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
      candidateCount: plan.candidateCount,
      categoryDiversity: summary.categoryDiversity,
      neighbourhoodDiversity: summary.neighbourhoodDiversity,
      stopKindDiversity: summary.stopKindDiversity,
      recommendationVersion:
        RECOMMENDATION_VERSION,
      alcoholFree: draft.alcoholFree,
      // Only whether "Near me" was used, never the location.
      nearMe: Boolean(draft.startPoint)
    }
  });

  return NextResponse.json(plan);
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
