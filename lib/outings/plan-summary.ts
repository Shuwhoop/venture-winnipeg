/*
 * Turning picked stops into the outing the results page shows: the stop
 * list with times and reasons, the plan title, the cost total, the
 * requested-vs-found counts, the plan status and the warnings.
 * Moved unchanged from app/api/outings/generate/route.ts.
 */
import type {
  OutingDraft,
  StopKind,
  StopMix
} from "@/lib/outings/outing-draft";
import type {
  Listing
} from "@/lib/types";

import {
  formatMinutes,
  getListingText,
  normalize
} from "./listing-match.ts";
import {
  getStopReason
} from "./outing-scoring.ts";
import {
  countSequence,
  type RequestedSlot
} from "./stop-sequence.ts";
import type {
  ProposedStop
} from "./stop-planner.ts";

export type PlannedStop = {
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

export type PlanStatus =
  | "complete"
  | "partial"
  | "empty";

export type PlanSummary = {
  estimatedTotalCad: number | null;
  warnings: string[];
  requestedMix: StopMix;
  actualMix: StopMix;
  requestedStopCount: number;
  actualStopCount: number;
  missingStopCount: number;
  planStatus: PlanStatus;
  categoryDiversity: number;
  neighbourhoodDiversity: number;
  stopKindDiversity: number;
};

const categoryLabels:
  Array<{
    key: keyof StopMix;
    label: string;
  }> = [
    { key: "food", label: "food" },
    { key: "events", label: "event" },
    { key: "drinks", label: "drinks" }
  ];

export function getPlanTitle(
  draft: OutingDraft,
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

export function toPlannedStops(
  proposedStops: ProposedStop[],
  draft: OutingDraft
): PlannedStop[] {
  return proposedStops.map(
    (stop, index) => ({
      order: index + 1,
      kind: stop.candidate.kind,
      startTime: formatMinutes(stop.start),
      endTime: formatMinutes(stop.end),
      durationMinutes: stop.end - stop.start,
      travelFromPreviousMinutes:
        stop.travelFromPreviousMinutes,
      estimatedCostCad:
        stop.candidate.estimatedCostCad,
      reason: getStopReason(
        stop.candidate,
        draft
      ),
      listing: stop.candidate.listing
    })
  );
}

export function summarizePlan(
  stops: PlannedStop[],
  requestedSlots: RequestedSlot[],
  draft: OutingDraft
): PlanSummary {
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
          (total, value) =>
            total + value,
          0
        )
      : null;

  const warnings:
    string[] = [];

  if (stops.length === 0) {
    warnings.push(
      "No verified listings matched the selected date, time, hours, categories, and preferences."
    );
  }

  const requestedMix =
    countSequence(
      requestedSlots.map(
        (slot) => slot.kind
      )
    );

  const actualMix =
    countSequence(
      stops.map(
        (stop) => stop.kind
      )
    );

  for (const category of categoryLabels) {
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

  const planStatus: PlanStatus =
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

  return {
    estimatedTotalCad,
    warnings: Array.from(
      new Set(warnings)
    ),
    requestedMix,
    actualMix,
    requestedStopCount,
    actualStopCount,
    missingStopCount,
    planStatus,
    categoryDiversity:
      new Set(
        stops.map(
          (stop) =>
            stop.listing.category
        )
      ).size,
    neighbourhoodDiversity:
      new Set(
        stops
          .map(
            (stop) =>
              stop.listing.neighbourhood
          )
          .filter(Boolean)
      ).size,
    stopKindDiversity:
      new Set(
        stops.map(
          (stop) => stop.kind
        )
      ).size
  };
}
