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

import {
  type OutingDraft
} from "@/lib/outings/outing-draft";

import type {
  GeneratedOutingPlan,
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
  renumberWithTravel
} from "@/lib/outings/travel-estimate";

import {
  formatMinutes,
  getListingKey,
  getListingKind,
  isAlcoholFocused,
  isPreviouslyVisited,
  matchesAnyTerm,
  isOutingEligible
} from "@/lib/outings/listing-match";

import {
  parseClockTime,
  parseDurationHours
} from "@/lib/outings/scheduling";

import {
  getCandidateIntervals,
  getNormalizedStopTimes,
  parseStopEditRequest,
  scoreSimilarListing
} from "@/lib/outings/stop-edit";

import {
  getRepeatPenalty
} from "@/lib/outings/stop-planner";

import type {
  Listing
} from "@/lib/types";

type AddStopKind =
  | "food"
  | "event"
  | "drinks";

type AddStopRequest = {
  draft: OutingDraft;
  plan: GeneratedOutingPlan;
  requestedKind: AddStopKind;
  excludedListingKeys: string[];
  previewOnly: boolean;
  selectedListingKey: string | null;
};

type AddStopOption = {
  key: string;
  kind: AddStopKind;
  name: string;
  category: string;
  subtitle: string;
  neighbourhood: string;
  startTime: string;
  endTime: string;
  insertionIndex: number;
  positionLabel: string;
  estimatedCostCad: number | null;
  travelMinutes: number;
  fitReason: string;
};

type AddCandidate = {
  listing: Listing;
  start: number;
  end: number;
  insertionIndex: number;
  score: number;
  estimatedCostCad:
    | number
    | null;
  matchedInterests: string[];
};

function parseAddRequest(
  value: unknown
): AddStopRequest | null {
  if (
    !value ||
    typeof value !== "object"
  ) {
    return null;
  }

  const body =
    value as Record<
      string,
      unknown
    >;

  const requestedKind =
    body.requestedKind;

  if (
    requestedKind !== "food" &&
    requestedKind !== "event" &&
    requestedKind !== "drinks"
  ) {
    return null;
  }

  const base =
    parseStopEditRequest({
      ...body,
      stopOrder: 1
    });

  if (!base) {
    return null;
  }

  return {
    draft: base.draft,
    plan: base.plan,
    requestedKind,
    excludedListingKeys:
      base.excludedListingKeys,
    previewOnly:
      body.previewOnly === true,
    selectedListingKey:
      typeof body.selectedListingKey === "string" &&
      body.selectedListingKey.trim()
        ? body.selectedListingKey.trim()
        : null
  };
}

function incrementMix(
  mix:
    | {
        food: number;
        events: number;
        drinks: number;
      }
    | undefined,
  kind: AddStopKind
): {
  food: number;
  events: number;
  drinks: number;
} {
  const next = {
    food:
      mix?.food ?? 0,
    events:
      mix?.events ?? 0,
    drinks:
      mix?.drinks ?? 0
  };

  if (kind === "event") {
    next.events += 1;
  } else {
    next[kind] += 1;
  }

  return next;
}

function findSlotForListing(
  listing: Listing,
  orderedStops:
    GeneratedOutingStop[],
  normalizedTimes:
    Map<
      number,
      {
        start: number;
        end: number;
      }
    >,
  draft: OutingDraft,
  windowStart: number,
  windowEnd: number
): {
  start: number;
  end: number;
  insertionIndex: number;
  travelPenalty: number;
} | null {
  const intervals =
    getCandidateIntervals(
      listing,
      draft.date
    );

  for (
    let insertionIndex = 0;
    insertionIndex <=
      orderedStops.length;
    insertionIndex += 1
  ) {
    const previousStop =
      insertionIndex > 0
        ? orderedStops[
            insertionIndex - 1
          ]
        : null;

    const nextStop =
      insertionIndex <
      orderedStops.length
        ? orderedStops[
            insertionIndex
          ]
        : null;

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

    if (
      previousStop &&
      !fitsTransportation(
        previousStop.listing,
        listing,
        draft.transportation,
        draft.maxTravelMinutes
      )
    ) {
      continue;
    }

    if (
      nextStop &&
      !fitsTransportation(
        listing,
        nextStop.listing,
        draft.transportation,
        draft.maxTravelMinutes
      )
    ) {
      continue;
    }

    const previousTravel =
      previousStop
        ? getTravelMinutes(
            previousStop.listing,
            listing,
            draft.transportation
          )
        : 0;

    const nextTravel =
      nextStop
        ? getTravelMinutes(
            listing,
            nextStop.listing,
            draft.transportation
          )
        : 0;

    const earliest =
      previousTimes
        ? previousTimes.end +
          previousTravel
        : windowStart;

    const latestEnd =
      nextTimes
        ? nextTimes.start -
          nextTravel
        : windowEnd;

    if (
      latestEnd - earliest < 45
    ) {
      continue;
    }

    for (
      const interval
      of intervals
    ) {
      if (
        listing.type ===
        "event"
      ) {
        const start =
          interval.start;

        const duration =
          Math.min(
            120,
            interval.end -
              start,
            latestEnd -
              start
          );

        if (
          start >= earliest &&
          duration >= 45 &&
          start + duration <=
            latestEnd
        ) {
          return {
            start,
            end:
              start + duration,
            insertionIndex,
            travelPenalty:
              previousTravel +
              nextTravel
          };
        }

        continue;
      }

      const start =
        Math.max(
          earliest,
          interval.start
        );

      const duration = 60;

      if (
        start + duration <=
          interval.end &&
        start + duration <=
          latestEnd
      ) {
        return {
          start,
          end:
            start + duration,
          insertionIndex,
          travelPenalty:
            previousTravel +
            nextTravel
        };
      }
    }
  }

  return null;
}

async function handleAddStopPost(
  request: Request
) {
  const bodyResult = await readProtectedJson(
    request,
    {
      maxBodyBytes: 300_000,
      invalidJsonMessage: "The add-stop request was not valid JSON."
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
    parseAddRequest(
      rawBody
    );

  if (!parsed) {
    return NextResponse.json(
      {
        error:
          "The add-stop request was incomplete."
      },
      {
        status: 400
      }
    );
  }

  const {
    draft,
    plan,
    requestedKind,
    excludedListingKeys
  } = parsed;

  if (
    plan.stops.length >= 5
  ) {
    return NextResponse.json(
      {
        error:
          "An outing can currently contain up to five stops."
      },
      {
        status: 400
      }
    );
  }

  if (
    requestedKind ===
      "drinks" &&
    draft.alcoholFree
  ) {
    return NextResponse.json(
      {
        error:
          "Drinks places cannot be added while the outing is alcohol-free."
      },
      {
        status: 400
      }
    );
  }

  const windowStart =
    parseClockTime(
      draft.startTime
    );

  if (
    windowStart === null
  ) {
    return NextResponse.json(
      {
        error:
          "The outing start time could not be read."
      },
      {
        status: 400
      }
    );
  }

  const windowEnd =
    windowStart +
    parseDurationHours(
      draft.duration
    ) * 60;

  const orderedStops =
    [...plan.stops].sort(
      (first, second) =>
        first.order -
        second.order
    );

  const normalizedTimes =
    getNormalizedStopTimes(
      orderedStops
    );

  const usedKeys =
    new Set<string>([
      ...orderedStops.map(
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

  const currentKnownCost =
    orderedStops.reduce(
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
    AddCandidate[] = [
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
            usedKeys.has(
              getListingKey(
                listing
              )
            ) ||
            !isOutingEligible(listing) ||
            getListingKind(
              listing
            ) !== requestedKind ||
            (
              draft.alcoholFree &&
              isAlcoholFocused(
                listing
              )
            ) ||
            matchesAnyTerm(
              listing,
              draft.avoidTerms
            )
          ) {
            return false;
          }

          const estimatedCost =
            getEstimatedCost(
              listing
            );

          return !(
            budgetLimit !== null &&
            estimatedCost !== null &&
            currentKnownCost +
              estimatedCost >
              budgetLimit
          );
        }
      )
      .flatMap(
        (listing) => {
          const slot =
            findSlotForListing(
              listing,
              orderedStops,
              normalizedTimes,
              draft,
              windowStart,
              windowEnd
            );

          if (!slot) {
            return [];
          }

          const referenceListing =
            orderedStops[
              Math.max(
                0,
                Math.min(
                  orderedStops.length -
                    1,
                  slot.insertionIndex -
                    1
                )
              )
            ]?.listing ??
            listing;

          const {
            score,
            matchedInterests
          } = scoreSimilarListing(
            listing,
            referenceListing,
            draft,
            false
          );

          const repeatPenalty =
            getRepeatPenalty(
              listing,
              orderedStops.map(
                (stop) =>
                  stop.listing
              )
            );

          return [
            {
              listing,
              start:
                slot.start,
              end:
                slot.end,
              insertionIndex:
                slot.insertionIndex,
              score:
                score -
                repeatPenalty -
                slot.travelPenalty *
                  0.2,
              estimatedCostCad:
                getEstimatedCost(
                  listing
                ),
              matchedInterests
            }
          ];
        }
      )
      .sort(
        (first, second) =>
          second.score -
          first.score
      );

  const optionPreviews: AddStopOption[] =
    candidates
      .slice(0, 5)
      .map((candidate) => {
        const previousStop =
          candidate.insertionIndex > 0
            ? orderedStops[candidate.insertionIndex - 1]
            : null;

        const nextStop =
          candidate.insertionIndex < orderedStops.length
            ? orderedStops[candidate.insertionIndex]
            : null;

        const travelMinutes =
          (previousStop
            ? getTravelMinutes(
                previousStop.listing,
                candidate.listing,
                draft.transportation
              )
            : 0) +
          (nextStop
            ? getTravelMinutes(
                candidate.listing,
                nextStop.listing,
                draft.transportation
              )
            : 0);

        const positionLabel =
          candidate.insertionIndex === 0
            ? "Start of the route"
            : candidate.insertionIndex >= orderedStops.length
              ? "End of the route"
              : `Between stops ${candidate.insertionIndex} and ${candidate.insertionIndex + 1}`;

        const fitReason =
          candidate.matchedInterests.length > 0
            ? `Fits ${candidate.matchedInterests.slice(0, 2).join(" and ").toLowerCase()}`
            : travelMinutes <= draft.maxTravelMinutes
              ? "Fits the timing and travel window"
              : "Best verified fit for this route";

        return {
          key: getListingKey(candidate.listing),
          kind: requestedKind,
          name: candidate.listing.name,
          category: candidate.listing.category,
          subtitle: candidate.listing.subtitle,
          neighbourhood:
            candidate.listing.neighbourhood || "Winnipeg",
          startTime: formatMinutes(candidate.start),
          endTime: formatMinutes(candidate.end),
          insertionIndex: candidate.insertionIndex,
          positionLabel,
          estimatedCostCad: candidate.estimatedCostCad,
          travelMinutes,
          fitReason
        };
      });

  if (parsed.previewOnly) {
    if (optionPreviews.length === 0) {
      return NextResponse.json(
        {
          error:
            `No verified ${requestedKind} stop fits the remaining time, budget, and travel gaps.`
        },
        {
          status: 404
        }
      );
    }

    return NextResponse.json({
      requestedKind,
      options: optionPreviews,
      candidateCount: candidates.length
    });
  }

  const selected =
    parsed.selectedListingKey
      ? candidates.find(
          (candidate) =>
            getListingKey(candidate.listing) ===
            parsed.selectedListingKey
        )
      : candidates[0];

  if (!selected) {
    return NextResponse.json(
      {
        error:
          parsed.selectedListingKey
            ? "That option is no longer available for this route. Choose another one."
            : `No verified ${requestedKind} stop fits the remaining time, budget, and travel gaps.`
      },
      {
        status: 404
      }
    );
  }

  const insertedStop:
    GeneratedOutingStop = {
      order:
        selected.insertionIndex +
        1,
      kind:
        requestedKind,
      startTime:
        formatMinutes(
          selected.start
        ),
      endTime:
        formatMinutes(
          selected.end
        ),
      durationMinutes:
        selected.end -
        selected.start,
      travelFromPreviousMinutes:
        null,
      estimatedCostCad:
        selected.estimatedCostCad,
      reason:
        `Added as another ${requestedKind} stop that fits the remaining route.`,
      listing:
        selected.listing
    };

  const stopsInOrder = [
    ...orderedStops.slice(
      0,
      selected.insertionIndex
    ),
    insertedStop,
    ...orderedStops.slice(
      selected.insertionIndex
    )
  ];
  const updatedStops = renumberWithTravel(
    stopsInOrder,
    draft.transportation
  );

  const previousRequestedStopCount =
    resolveRequestedStopCount(plan);

  const fillingMissingSlot =
    previousRequestedStopCount >
    plan.stops.length;

  const requestedStopCount =
    fillingMissingSlot
      ? previousRequestedStopCount
      : previousRequestedStopCount + 1;

  const requestedMix =
    fillingMissingSlot
      ? plan.requestedMix
      : incrementMix(
          plan.requestedMix,
          requestedKind
        );

  const updatedPlan =
    withOutingPlanMetrics(
      {
        ...plan,
        generatedAt:
          new Date().toISOString(),
        requestedMix,
        stops: updatedStops,
        candidateCount:
          candidates.length
      },
      {
        requestedStopCount,
        requestedMix,
        partySize:
          draft.partySize
      }
    );

  await recordServerBetaEvent({
    request,
    eventName: "outing_stop_added",
    pagePath: "/build-outing/results",
    properties: {
      addedKind: requestedKind,
      addedListingKey:
        getListingKey(selected.listing),
      candidateCount: candidates.length,
      recommendationVersion:
        plan.recommendationVersion ||
        "route-score-v1"
    }
  });

  return NextResponse.json({
    plan:
      updatedPlan,
    addedKind:
      requestedKind,
    addedListingKey:
      getListingKey(
        selected.listing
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
      scope: "outing-add-stop",
      limit: 80,
      windowMs: 10 * 60 * 1000,
      maxBodyBytes: 300_000
    }
  );

  if (blocked) {
    return blocked;
  }

  try {
    return await handleAddStopPost(request);
  } catch (error) {
    return unexpectedApiError(
      "outing-add-stop",
      request,
      error,
      "Venture could not add that stop right now."
    );
  }
}
