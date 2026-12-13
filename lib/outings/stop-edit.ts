// Shared by the "add a stop" and "replace a stop" routes: reading the
// request, reading the current plan's stop times, and scoring a candidate
// against the stop it would sit beside or replace.

import {
  parseOutingDraft,
  type OutingDraft
} from "@/lib/outings/outing-draft";
import {
  getListingText,
  getMatchedInterests,
  isPreviouslyVisited,
  normalize
} from "@/lib/outings/listing-match";
import {
  getEventIntervals,
  getPlaceIntervals,
  type TimeInterval
} from "@/lib/outings/scheduling";
import type {
  GeneratedOutingPlan,
  GeneratedOutingStop
} from "@/lib/saved-outings";
import type { Listing } from "@/lib/types";

export type StopEditRequest = {
  draft: OutingDraft;
  plan: GeneratedOutingPlan;
  stopOrder: number;
  excludedListingKeys: string[];
  previewOnly: boolean;
};

export function isStringArray(
  value: unknown
): value is string[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) =>
        typeof item === "string"
    )
  );
}

export function parseStopEditRequest(
  value: unknown
): StopEditRequest | null {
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

  const draft =
    parseOutingDraft(body.draft);

  const plan =
    body.plan as
      | GeneratedOutingPlan
      | undefined;

  if (
    !draft ||
    !plan ||
    typeof plan !== "object" ||
    !Array.isArray(plan.stops) ||
    typeof body.stopOrder !== "number"
  ) {
    return null;
  }

  const excludedListingKeys =
    body.excludedListingKeys === undefined
      ? []
      : isStringArray(
          body.excludedListingKeys
        )
        ? body.excludedListingKeys
        : null;

  if (!excludedListingKeys) {
    return null;
  }

  return {
    draft,
    plan,
    stopOrder: body.stopOrder,
    excludedListingKeys,
    previewOnly: body.previewOnly === true
  };
}

function parseDisplayTime(
  value: string
): number | null {
  const match =
    value
      .trim()
      .match(
        /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i
      );

  if (!match) {
    return null;
  }

  let hour =
    Number(match[1]);

  const minute =
    Number(match[2]);

  const period =
    match[3].toUpperCase();

  if (
    hour < 1 ||
    hour > 12 ||
    minute < 0 ||
    minute > 59
  ) {
    return null;
  }

  if (hour === 12) {
    hour = 0;
  }

  if (period === "PM") {
    hour += 12;
  }

  return hour * 60 + minute;
}

export function getNormalizedStopTimes(
  stops: GeneratedOutingStop[]
): Map<
  number,
  {
    start: number;
    end: number;
  }
> {
  const result =
    new Map<
      number,
      {
        start: number;
        end: number;
      }
    >();

  let previousEnd:
    number | null = null;

  const orderedStops =
    [...stops].sort(
      (first, second) =>
        first.order -
        second.order
    );

  for (
    const stop
    of orderedStops
  ) {
    const parsedStart =
      parseDisplayTime(
        stop.startTime
      );

    const parsedEnd =
      parseDisplayTime(
        stop.endTime
      );

    if (
      parsedStart === null ||
      parsedEnd === null
    ) {
      continue;
    }

    let start =
      parsedStart;

    let end =
      parsedEnd;

    if (
      previousEnd !== null
    ) {
      while (
        start <
        previousEnd
      ) {
        start += 1440;
      }
    }

    while (end <= start) {
      end += 1440;
    }

    result.set(
      stop.order,
      {
        start,
        end
      }
    );

    previousEnd = end;
  }

  return result;
}

/** Scores a candidate by how well it fits the draft and how close it is to the target stop. */
/*
 * rewardSameCategory: true when replacing a stop (a cafe swapped for
 * another cafe is what people expect); false when adding a stop next to
 * one, so the new stop is not pushed toward a repeat of its neighbour.
 */
export function scoreSimilarListing(
  listing: Listing,
  targetListing: Listing,
  draft: OutingDraft,
  rewardSameCategory = true
): {
  score: number;
  matchedInterests: string[];
} {
  const text =
    getListingText(
      listing
    );

  const matchedInterests =
    getMatchedInterests(
      listing,
      draft.interests
    );

  let score =
    matchedInterests.length * 6;

  for (
    const term
    of draft.mustIncludeTerms
  ) {
    if (
      text.includes(
        normalize(term)
      )
    ) {
      score += 10;
    }
  }

  if (
    listing.type ===
    targetListing.type
  ) {
    score += 12;
  }

  if (
    rewardSameCategory &&
    normalize(
      listing.category
    ) ===
    normalize(
      targetListing.category
    )
  ) {
    score += 6;
  }

  if (
    draft.neighbourhoods.some(
      (neighbourhood) =>
        normalize(
          listing.neighbourhood
        ).includes(
          normalize(
            neighbourhood
          )
        )
    )
  ) {
    score += 8;
  }

  if (
    normalize(
      listing.neighbourhood
    ) ===
    normalize(
      targetListing.neighbourhood
    )
  ) {
    score += 4;
  }

  if (
    listing.rating &&
    listing.rating >= 4.5
  ) {
    score += 2;
  }

  if (draft.discoveryPreference === "mix") {
    score += isPreviouslyVisited(
      listing,
      draft
    )
      ? -5
      : 9;
  }

  if (
    listing.verification ===
      "official_source"
  ) {
    score += 3;
  }

  return {
    score,
    matchedInterests
  };
}

/** When a listing is open (place) or running (event) on the given date, in minutes from midnight. */
export function getCandidateIntervals(
  listing: Listing,
  date: string
): TimeInterval[] {
  return listing.type === "event"
    ? getEventIntervals(listing, date)?.intervals ?? []
    : getPlaceIntervals(listing, date);
}
