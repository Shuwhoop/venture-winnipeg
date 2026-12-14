import { NextResponse } from "next/server";

import {
  protectMutationRequest,
  readProtectedJson,
  unexpectedApiError
} from "@/lib/api/production-protection";

import {
  validateOutingMutationShape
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

import type {
  GeneratedOutingStop
} from "@/lib/saved-outings";

import {
  resolveRequestedStopCount,
  withOutingPlanMetrics
} from "@/lib/outing-plan-metrics";

import {
  fitsTransportation,
  getBudgetLimit,
  getEstimatedCost,
  getTravelMinutes
} from "@/lib/outings/constraints";

import {
  getListingKey,
  getListingKind,
  isAlcoholFocused,
  isPreviouslyVisited,
  matchesAnyTerm,
  isOutingEligible
} from "@/lib/outings/listing-match";

import {
  getCandidateIntervals,
  getNormalizedStopTimes,
  parseStopEditRequest,
  scoreSimilarListing
} from "@/lib/outings/stop-edit";

import type {
  Listing
} from "@/lib/types";

type ReplacementCandidate = {
  listing: Listing;
  score: number;
  estimatedCostCad: number | null;
  matchedInterests: string[];
};

function isAvailableForSlot(
  listing: Listing,
  dateKey: string,
  start: number,
  end: number
): boolean {
  return getCandidateIntervals(
    listing,
    dateKey
  ).some(
    (interval) =>
      start >= interval.start &&
      end <= interval.end
  );
}

function createReason(
  candidate: ReplacementCandidate,
  targetListing: Listing
): string {
  if (
    candidate.listing.type ===
    targetListing.type
  ) {
    return "Keeps the same kind of stop and fits the route.";
  }

  return "Fits the open time and travel window.";
}

async function handleReplaceStopPost(
  request: Request
) {
  const bodyResult = await readProtectedJson(
    request,
    {
      maxBodyBytes: 300_000,
      invalidJsonMessage: "The replacement request was not valid JSON."
    }
  );

  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const rawBody = bodyResult.value;
  const requestShape = validateOutingMutationShape(rawBody);

  if (!requestShape.ok) {
    return NextResponse.json(
      { error: requestShape.error },
      { status: 400 }
    );
  }

  const parsed =
    parseStopEditRequest(rawBody);

  if (!parsed) {
    return NextResponse.json(
      {
        error:
          "The replacement request was incomplete."
      },
      {
        status: 400
      }
    );
  }

  const {
    draft,
    plan,
    stopOrder,
    excludedListingKeys,
    previewOnly
  } = parsed;

  const targetStop =
    plan.stops.find(
      (stop) =>
        stop.order ===
        stopOrder
    );

  if (!targetStop) {
    return NextResponse.json(
      {
        error:
          "The selected stop could not be found."
      },
      {
        status: 404
      }
    );
  }

  const targetKind =
    targetStop.kind ??
    getListingKind(
      targetStop.listing
    );

  const normalizedTimes =
    getNormalizedStopTimes(
      plan.stops
    );

  const targetTimes =
    normalizedTimes.get(
      stopOrder
    );

  if (!targetTimes) {
    return NextResponse.json(
      {
        error:
          "The selected stop time could not be read."
      },
      {
        status: 400
      }
    );
  }

  const previousStop =
    plan.stops.find(
      (stop) =>
        stop.order ===
        stopOrder - 1
    );

  const nextStop =
    plan.stops.find(
      (stop) =>
        stop.order ===
        stopOrder + 1
    );

  const previousTimes =
    previousStop
      ? normalizedTimes.get(
          previousStop.order
        )
      : null;

  const nextTimes =
    nextStop
      ? normalizedTimes.get(
          nextStop.order
        )
      : null;

  const usedListingKeys =
    new Set<string>([
      ...plan.stops.map(
        (stop) =>
          getListingKey(
            stop.listing
          )
      ),

      ...excludedListingKeys
    ]);

  const budgetLimit =
    getBudgetLimit(
      draft.budget
    );

  const otherKnownCost =
    plan.stops
      .filter(
        (stop) =>
          stop.order !==
          stopOrder
      )
      .reduce(
        (
          total,
          stop
        ) =>
          total +
          (
            stop.estimatedCostCad ??
            0
          ),
        0
      );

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

  const candidates:
    ReplacementCandidate[] = [
      ...events,
      ...places
    ]
      .filter(
        (listing) => {
          if (
            draft.discoveryPreference === "new-only" &&
            isPreviouslyVisited(listing, draft)
          ) {
            return false;
          }

          if (
            usedListingKeys.has(
              getListingKey(
                listing
              )
            )
          ) {
            return false;
          }

          if (
            getListingKind(
              listing
            ) !== targetKind
          ) {
            return false;
          }

          if (
            !isOutingEligible(listing)
          ) {
            return false;
          }

          if (
            draft.alcoholFree &&
            isAlcoholFocused(
              listing
            )
          ) {
            return false;
          }

          if (
            matchesAnyTerm(
              listing,
              draft.avoidTerms
            )
          ) {
            return false;
          }

          if (
            !isAvailableForSlot(
              listing,
              draft.date,
              targetTimes.start,
              targetTimes.end
            )
          ) {
            return false;
          }

          const estimatedCost =
            getEstimatedCost(
              listing
            );

          if (
            budgetLimit !== null &&
            estimatedCost !== null &&
            otherKnownCost +
              estimatedCost >
              budgetLimit
          ) {
            return false;
          }

          if (
            previousStop &&
            previousTimes
          ) {
            if (
              !fitsTransportation(
                previousStop.listing,
                listing,
                draft.transportation,
                draft.maxTravelMinutes
              )
            ) {
              return false;
            }

            const travelMinutes =
              getTravelMinutes(
                previousStop.listing,
                listing,
                draft.transportation
              );

            if (
              previousTimes.end +
                travelMinutes >
              targetTimes.start
            ) {
              return false;
            }
          }

          if (
            nextStop &&
            nextTimes
          ) {
            if (
              !fitsTransportation(
                listing,
                nextStop.listing,
                draft.transportation,
                draft.maxTravelMinutes
              )
            ) {
              return false;
            }

            const travelMinutes =
              getTravelMinutes(
                listing,
                nextStop.listing,
                draft.transportation
              );

            if (
              targetTimes.end +
                travelMinutes >
              nextTimes.start
            ) {
              return false;
            }
          }

          return true;
        }
      )
      .map(
        (listing) => {
          const {
            score,
            matchedInterests
          } = scoreSimilarListing(
            listing,
            targetStop.listing,
            draft
          );

          return {
            listing,
            score,
            matchedInterests,

            estimatedCostCad:
              getEstimatedCost(
                listing
              )
          };
        }
      )
      .sort(
        (first, second) =>
          second.score -
          first.score
      );

  const replacement =
    candidates[0];

  if (!replacement) {
    return NextResponse.json(
      {
        error:
          "No other verified listing fits this exact time, budget, and travel window."
      },
      {
        status: 404
      }
    );
  }

  const travelFromPrevious =
    previousStop
      ? getTravelMinutes(
          previousStop.listing,
          replacement.listing,
          draft.transportation
        )
      : null;

  const replacementStop:
    GeneratedOutingStop = {
      ...targetStop,

      kind:
        getListingKind(
          replacement.listing
        ),

      travelFromPreviousMinutes:
        travelFromPrevious,

      estimatedCostCad:
        replacement.estimatedCostCad,

      reason:
        createReason(
          replacement,
          targetStop.listing
        ),

      listing:
        replacement.listing
  };

  const updatedStops =
    plan.stops
      .map(
        (stop) => {
          if (
            stop.order ===
            stopOrder
          ) {
            return replacementStop;
          }

          if (
            nextStop &&
            stop.order ===
              nextStop.order
          ) {
            return {
              ...stop,

              travelFromPreviousMinutes:
                getTravelMinutes(
                  replacement.listing,
                  nextStop.listing,
                  draft.transportation
                )
            };
          }

          return stop;
        }
      )
      .sort(
        (first, second) =>
          first.order -
          second.order
      );

  const updatedPlan =
    withOutingPlanMetrics(
      {
        ...plan,
        generatedAt:
          new Date().toISOString(),
        stops:
          updatedStops,
        candidateCount:
          candidates.length
      },
      {
        requestedStopCount:
          resolveRequestedStopCount(plan),
        requestedMix:
          plan.requestedMix,
        partySize:
          draft.partySize
      }
    );

  if (!previewOnly) {
    await recordServerBetaEvent({
      request,
      eventName: "outing_stop_replaced",
      pagePath: "/build-outing/results",
      properties: {
        stopOrder,
        previousListingKey:
          getListingKey(targetStop.listing),
        replacementListingKey:
          getListingKey(replacement.listing),
        candidateCount: candidates.length,
        recommendationVersion:
          plan.recommendationVersion ||
          "route-score-v1"
      }
    });
  }

  return NextResponse.json({
    plan: updatedPlan,

    replacedOrder:
      stopOrder,

    previousListingKey:
      getListingKey(
        targetStop.listing
      ),

    replacementListingKey:
      getListingKey(
        replacement.listing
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
      scope: "outing-replace-stop",
      limit: 80,
      windowMs: 10 * 60 * 1000,
      maxBodyBytes: 300_000
    }
  );

  if (blocked) {
    return blocked;
  }

  try {
    return await handleReplaceStopPost(request);
  } catch (error) {
    return unexpectedApiError(
      "outing-replace-stop",
      request,
      error,
      "Venture could not replace that stop right now."
    );
  }
}
