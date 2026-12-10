/*
 * Picking stops and working out their times for an outing: given the
 * ordered slots (stop-sequence.ts) and scored candidates
 * (outing-scoring.ts), choose a listing for each slot, fit it around any
 * fixed-time event, and keep travel, opening hours and budget in mind.
 * Moved unchanged from app/api/outings/generate/route.ts.
 */
import type {
  OutingDraft
} from "@/lib/outings/outing-draft";
import type {
  Listing
} from "@/lib/types";

import {
  fitsTransportation,
  getTravelMinutes
} from "./constraints.ts";
import {
  getEarliestAvailableStart,
  getLatestAvailableStart,
  isAvailableForSlot
} from "./scheduling.ts";
import {
  getListingKey
} from "./listing-match.ts";
import {
  canAffordCandidate,
  getStopDuration,
  type Candidate
} from "./outing-scoring.ts";
import type {
  RequestedSlot
} from "./stop-sequence.ts";

type GenerateOutingRequest =
  OutingDraft;

export type ProposedStop = {
  candidate: Candidate;
  start: number;
  end: number;
  travelFromPreviousMinutes:
    | number
    | null;
};

export function getCandidateForSlot(
  slot: RequestedSlot,
  candidates: Candidate[],
  usedKeys: Set<string>
): Candidate[] {
  return candidates
    .filter(
      (candidate) => {
        const key =
          getListingKey(
            candidate.listing
          );

        if (
          usedKeys.has(key) ||
          candidate.kind !==
            slot.kind
        ) {
          return false;
        }

        return (
          !slot.listingKey ||
          slot.listingKey === key
        );
      }
    )
    .sort(
      (first, second) =>
        second.score -
        first.score
    );
}

function chooseProposal(
  proposals: Array<{
    stop: ProposedStop;
    contextualScore: number;
  }>,
  draft: GenerateOutingRequest
): ProposedStop | null {
  const ordered =
    proposals.sort(
      (first, second) =>
        second.contextualScore -
        first.contextualScore
    );

  if (
    ordered.length === 0
  ) {
    return null;
  }

  if (
    draft.buildMethod !==
      "surprise" ||
    ordered.length === 1
  ) {
    return ordered[0].stop;
  }

  /*
   * Surprise routes choose from the
   * best verified fits instead of
   * repeating the exact same winner.
   * Squaring the random value keeps
   * the strongest candidates more
   * likely than the edge cases.
   */
  const shortlist =
    ordered.slice(
      0,
      Math.min(
        5,
        ordered.length
      )
    );

  const randomIndex =
    Math.floor(
      Math.pow(
        Math.random(),
        2
      ) *
      shortlist.length
    );

  return shortlist[
    Math.min(
      randomIndex,
      shortlist.length - 1
    )
  ].stop;
}

export function chooseForwardStop(
  slot: RequestedSlot,
  candidates: Candidate[],
  usedKeys: Set<string>,
  draft: GenerateOutingRequest,
  earliestTime: number,
  windowEnd: number,
  previousListing:
    | Listing
    | null,
  currentCost: number,
  budgetLimit: number | null
): ProposedStop | null {
  const proposals:
    Array<{
      stop: ProposedStop;
      contextualScore: number;
    }> = [];

  for (
    const candidate
    of getCandidateForSlot(
      slot,
      candidates,
      usedKeys
    )
  ) {
    if (
      !canAffordCandidate(
        currentCost,
        candidate,
        budgetLimit
      )
    ) {
      continue;
    }

    if (
      previousListing &&
      !fitsTransportation(
        previousListing,
        candidate.listing,
        draft.transportation,
        draft.maxTravelMinutes
      )
    ) {
      continue;
    }

    const travelMinutes =
      previousListing
        ? getTravelMinutes(
            previousListing,
            candidate.listing,
            draft.transportation
          )
        : 0;

    const earliestStart =
      earliestTime +
      travelMinutes;

    const candidateStart =
      candidate.fixedStart !==
        undefined
        ? candidate.fixedStart
        : getEarliestAvailableStart(
            candidate,
            earliestStart,
            draft.planningMode ===
                "solo" &&
              draft.soloPace ===
                "packed"
              ? 45
              : draft.planningMode ===
                    "solo" &&
                  draft.soloPace ===
                    "relaxed"
                ? 75
                : 60,
            windowEnd
          );

    if (
      candidateStart === null ||
      candidateStart <
        earliestStart
    ) {
      continue;
    }

    const duration =
      getStopDuration(
        candidate,
        draft,
        candidateStart,
        windowEnd
      );

    if (
      duration === null ||
      !isAvailableForSlot(
        candidate,
        candidateStart,
        duration
      ) ||
      candidateStart +
        duration >
        windowEnd
    ) {
      continue;
    }

    proposals.push({
      stop: {
        candidate,
        start:
          candidateStart,
        end:
          candidateStart +
          duration,
        travelFromPreviousMinutes:
          previousListing
            ? travelMinutes
            : null
      },
      contextualScore:
        candidate.score -
        travelMinutes * 0.22
    });
  }

  return chooseProposal(
    proposals,
    draft
  );
}

export function chooseBackwardStop(
  slot: RequestedSlot,
  candidates: Candidate[],
  usedKeys: Set<string>,
  draft: GenerateOutingRequest,
  latestBoundary: number,
  windowStart: number,
  nextListing: Listing,
  currentCost: number,
  budgetLimit: number | null
): ProposedStop | null {
  const proposals:
    Array<{
      stop: ProposedStop;
      contextualScore: number;
    }> = [];

  for (
    const candidate
    of getCandidateForSlot(
      slot,
      candidates,
      usedKeys
    )
  ) {
    if (
      !canAffordCandidate(
        currentCost,
        candidate,
        budgetLimit
      ) ||
      !fitsTransportation(
        candidate.listing,
        nextListing,
        draft.transportation,
        draft.maxTravelMinutes
      )
    ) {
      continue;
    }

    const travelMinutes =
      getTravelMinutes(
        candidate.listing,
        nextListing,
        draft.transportation
      );

    const latestEnd =
      latestBoundary -
      travelMinutes;

    const baseDuration =
      candidate.kind === "event"
        ? 90
        : draft.planningMode ===
              "solo" &&
            draft.soloPace ===
              "packed"
          ? 45
          : draft.planningMode ===
                "solo" &&
              draft.soloPace ===
                "relaxed"
            ? 75
            : 60;

    const candidateStart =
      candidate.fixedStart !==
        undefined
        ? candidate.fixedStart
        : getLatestAvailableStart(
            candidate,
            latestEnd,
            baseDuration,
            windowStart
          );

    if (
      candidateStart === null
    ) {
      continue;
    }

    const duration =
      getStopDuration(
        candidate,
        draft,
        candidateStart,
        latestEnd
      );

    if (
      duration === null ||
      candidateStart <
        windowStart ||
      candidateStart +
        duration >
        latestEnd ||
      !isAvailableForSlot(
        candidate,
        candidateStart,
        duration
      )
    ) {
      continue;
    }

    proposals.push({
      stop: {
        candidate,
        start:
          candidateStart,
        end:
          candidateStart +
          duration,
        travelFromPreviousMinutes:
          null
      },
      contextualScore:
        candidate.score -
        travelMinutes * 0.22
    });
  }

  return chooseProposal(
    proposals,
    draft
  );
}

export function normalizeProposedStops(
  stops: ProposedStop[],
  transportation: string
): ProposedStop[] {
  return [...stops]
    .sort(
      (first, second) =>
        first.start -
        second.start
    )
    .map(
      (stop, index, ordered) => ({
        ...stop,
        travelFromPreviousMinutes:
          index === 0
            ? null
            : getTravelMinutes(
                ordered[
                  index - 1
                ].candidate.listing,
                stop.candidate.listing,
                transportation
              )
      })
    );
}

export function buildPlanForSlots(
  slots: RequestedSlot[],
  candidates: Candidate[],
  draft: GenerateOutingRequest,
  windowStart: number,
  windowEnd: number,
  budgetLimit: number | null
): ProposedStop[] {
  if (
    slots.length === 0
  ) {
    return [];
  }

  const workingSlots =
    slots.map(
      (slot) => ({
        ...slot
      })
    );

  let pivotIndex =
    workingSlots.findIndex(
      (slot) => {
        if (!slot.listingKey) {
          return false;
        }

        return candidates.some(
          (candidate) =>
            getListingKey(
              candidate.listing
            ) ===
              slot.listingKey &&
            candidate.kind ===
              "event"
        );
      }
    );

  if (pivotIndex < 0) {
    pivotIndex =
      workingSlots.findIndex(
        (slot) =>
          slot.kind === "event"
      );

    if (pivotIndex >= 0) {
      const eventCandidates =
        candidates.filter(
          (candidate) =>
            candidate.kind ===
              "event"
        );

      const eventCandidate =
        draft.buildMethod ===
          "surprise" &&
        eventCandidates.length > 1
          ? eventCandidates[
              Math.floor(
                Math.pow(
                  Math.random(),
                  2
                ) *
                Math.min(
                  5,
                  eventCandidates.length
                )
              )
            ]
          : eventCandidates[0];

      if (eventCandidate) {
        workingSlots[
          pivotIndex
        ].listingKey =
          getListingKey(
            eventCandidate.listing
          );
      }
    }
  }

  if (pivotIndex >= 0) {
    const pivotSlot =
      workingSlots[
        pivotIndex
      ];

    const pivotCandidate =
      getCandidateForSlot(
        pivotSlot,
        candidates,
        new Set()
      )[0];

    if (
      pivotCandidate &&
      pivotCandidate.kind ===
        "event" &&
      pivotCandidate.fixedStart !==
        undefined
    ) {
      const pivotStart =
        pivotCandidate.fixedStart;

      const pivotDuration =
        getStopDuration(
          pivotCandidate,
          draft,
          pivotStart,
          windowEnd
        );

      if (
        pivotDuration !== null &&
        pivotStart >=
          windowStart &&
        pivotStart +
          pivotDuration <=
          windowEnd
      ) {
        const usedKeys =
          new Set<string>([
            getListingKey(
              pivotCandidate.listing
            )
          ]);

        const stops:
          ProposedStop[] = [
            {
              candidate:
                pivotCandidate,
              start:
                pivotStart,
              end:
                pivotStart +
                pivotDuration,
              travelFromPreviousMinutes:
                null
            }
          ];

        let currentCost =
          pivotCandidate.estimatedCostCad ??
          0;

        let latestBoundary =
          pivotStart;

        let nextListing =
          pivotCandidate.listing;

        for (
          let index =
            pivotIndex - 1;
          index >= 0;
          index -= 1
        ) {
          const selected =
            chooseBackwardStop(
              workingSlots[index],
              candidates,
              usedKeys,
              draft,
              latestBoundary,
              windowStart,
              nextListing,
              currentCost,
              budgetLimit
            );

          if (!selected) {
            continue;
          }

          stops.push(selected);
          usedKeys.add(
            getListingKey(
              selected.candidate
                .listing
            )
          );
          currentCost +=
            selected.candidate
              .estimatedCostCad ??
            0;
          latestBoundary =
            selected.start;
          nextListing =
            selected.candidate
              .listing;
        }

        let earliestTime =
          pivotStart +
          pivotDuration;

        let previousListing =
          pivotCandidate.listing;

        for (
          let index =
            pivotIndex + 1;
          index <
            workingSlots.length;
          index += 1
        ) {
          const selected =
            chooseForwardStop(
              workingSlots[index],
              candidates,
              usedKeys,
              draft,
              earliestTime,
              windowEnd,
              previousListing,
              currentCost,
              budgetLimit
            );

          if (!selected) {
            continue;
          }

          stops.push(selected);
          usedKeys.add(
            getListingKey(
              selected.candidate
                .listing
            )
          );
          currentCost +=
            selected.candidate
              .estimatedCostCad ??
            0;
          earliestTime =
            selected.end;
          previousListing =
            selected.candidate
              .listing;
        }

        return normalizeProposedStops(
          stops,
          draft.transportation
        ).slice(0, 5);
      }
    }
  }

  const stops:
    ProposedStop[] = [];

  const usedKeys =
    new Set<string>();

  let currentCost = 0;
  let currentTime =
    windowStart;

  let previousListing:
    Listing | null = null;

  for (
    const slot
    of workingSlots
  ) {
    const selected =
      chooseForwardStop(
        slot,
        candidates,
        usedKeys,
        draft,
        currentTime,
        windowEnd,
        previousListing,
        currentCost,
        budgetLimit
      );

    if (!selected) {
      continue;
    }

    stops.push(selected);
    usedKeys.add(
      getListingKey(
        selected.candidate
          .listing
      )
    );
    currentCost +=
      selected.candidate
        .estimatedCostCad ??
      0;
    currentTime =
      selected.end;
    previousListing =
      selected.candidate
        .listing;
  }

  return normalizeProposedStops(
    stops,
    draft.transportation
  ).slice(0, 5);
}
