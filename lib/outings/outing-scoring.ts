// Scores listings for an outing and turns them into candidates (kind,
// opening times, cost), plus each stop's reason and length. Runtime imports
// are relative `.ts` files with type-only imports themselves, so tests can
// load this file directly (tests/outing-scoring.test.mjs).
import type {
  GroupVibe,
  OutingDraft,
  StopKind
} from "@/lib/outings/outing-draft";
import type {
  Listing
} from "@/lib/types";

import {
  getEstimatedCost,
  isWithinBudget
} from "./constraints.ts";
import {
  getEventIntervals,
  getPlaceIntervals,
  intersectsWindow,
  type TimeInterval
} from "./scheduling.ts";
import {
  getListingKind,
  getListingText,
  getMatchedInterests,
  includesKeyword,
  isAlcoholFocused,
  isPreviouslyVisited,
  matchesAnyTerm,
  isOutingEligible
} from "./listing-match.ts";
import {
  neighbourhoodMatchesPreference
} from "../winnipeg-neighbourhoods.ts";
import {
  estimateTravelMinutes
} from "./travel-estimate.ts";

export type Candidate = {
  listing: Listing;
  kind: StopKind;
  score: number;
  intervals: TimeInterval[];
  fixedStart?: number;
  estimatedCostCad: number | null;
  matchedInterests: string[];
};

const outingTypeKeywords:
  Record<string, string[]> = {
    "date-night": [
      "restaurant",
      "dining",
      "music",
      "art",
      "theatre",
      "dessert",
      "cafe"
    ],

    "friends-night": [
      "music",
      "comedy",
      "gaming",
      "festival",
      "sports",
      "restaurant"
    ],

    "solo-outing": [
      "museum",
      "gallery",
      "market",
      "cafe",
      "workshop",
      "art"
    ],

    "family-plan": [
      "family",
      "kids",
      "children",
      "all ages",
      "market",
      "festival"
    ],

    "food-crawl": [
      "restaurant",
      "food",
      "cafe",
      "bakery",
      "dessert",
      "market"
    ],

    nightlife: [
      "nightlife",
      "music",
      "concert",
      "club",
      "bar",
      "late night"
    ],

    "budget-night": [
      "free",
      "market",
      "festival",
      "outdoor",
      "community"
    ],

    "surprise-me": []
  };

/**
 * "Near me": places a few minutes away score up to +8 (like a chosen
 * neighbourhood); about 25 min away is neutral; far away down to -6.
 */
export function getNearMeBonus(
  listing: Listing,
  draft: OutingDraft
): number {
  if (!draft.startPoint) {
    return 0;
  }

  const minutes =
    estimateTravelMinutes(
      draft.startPoint,
      listing,
      draft.transportation
    );

  return Math.max(
    -6,
    Math.min(8, 10 - minutes * 0.4)
  );
}

export function scoreListing(
  listing: Listing,
  draft: OutingDraft
): {
  score: number;
  matchedInterests: string[];
} {
  const text =
    getListingText(listing);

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
      includesKeyword(
        text,
        term
      )
    ) {
      score += 12;
    }
  }

  const typeKeywords =
    outingTypeKeywords[
      draft.outingTypeId
    ] ?? [];

  for (
    const keyword
    of typeKeywords
  ) {
    if (
      includesKeyword(
        text,
        keyword
      )
    ) {
      score += 3;
    }
  }

  if (
    draft.neighbourhoods.length >
    0
  ) {
    const neighbourhoodMatches =
      draft.neighbourhoods.some(
        (neighbourhood) =>
          neighbourhoodMatchesPreference(
            listing.neighbourhood,
            neighbourhood
          )
      );

    score +=
      neighbourhoodMatches
        ? 8
        : -3;
  }

  score += getNearMeBonus(
    listing,
    draft
  );

  if (
    draft.planningMode ===
    "solo"
  ) {
    if (
      draft.soloVibe ===
      "slow-reset"
    ) {
      if (
        [
          "cafe",
          "coffee",
          "museum",
          "gallery",
          "park",
          "book",
          "quiet"
        ].some(
          (keyword) =>
            text.includes(keyword)
        )
      ) {
        score += 6;
      }

      if (
        isAlcoholFocused(
          listing
        )
      ) {
        score -= 5;
      }
    }

    if (
      draft.soloVibe ===
      "curious-explorer" &&
      [
        "museum",
        "market",
        "gallery",
        "workshop",
        "festival",
        "art"
      ].some(
        (keyword) =>
          text.includes(keyword)
      )
    ) {
      score += 6;
    }

    if (
      draft.soloVibe ===
      "treat-myself" &&
      [
        "restaurant",
        "dessert",
        "bakery",
        "dining",
        "theatre",
        "spa"
      ].some(
        (keyword) =>
          text.includes(keyword)
      )
    ) {
      score += 6;
    }

    if (
      draft.soloVibe ===
      "social-solo" &&
      [
        "live music",
        "comedy",
        "market",
        "festival",
        "sports",
        "bar"
      ].some(
        (keyword) =>
          text.includes(keyword)
      )
    ) {
      score += 6;
    }
  }

  if (
    draft.planningMode ===
    "group"
  ) {
    const groupKeywords:
      Record<
        GroupVibe,
        string[]
      > = {
        "friends-night": [
          "bowling",
          "comedy",
          "gaming",
          "music",
          "restaurant",
          "sports"
        ],
        "date-night": [
          "dining",
          "restaurant",
          "dessert",
          "art",
          "theatre",
          "music"
        ],
        celebration: [
          "music",
          "bar",
          "cocktail",
          "dessert",
          "restaurant",
          "party"
        ],
        "family-plan": [
          "family",
          "kids",
          "children",
          "all ages",
          "market",
          "festival"
        ],
        nightlife: [
          "nightlife",
          "club",
          "bar",
          "concert",
          "music",
          "late night"
        ]
      };

    if (
      draft.groupVibe &&
      groupKeywords[
        draft.groupVibe
      ].some(
        (keyword) =>
          text.includes(keyword)
      )
    ) {
      score += 6;
    }

    if (
      draft.groupPriority ===
        "everyone-happy" &&
      listing.rating &&
      listing.rating >= 4.3
    ) {
      score += 4;
    }

    if (
      draft.groupPriority ===
        "budget-friendly" &&
      getEstimatedCost(
        listing
      ) === 0
    ) {
      score += 6;
    }
  }

  if (
    draft.outingTypeId ===
      "food-crawl"
  ) {
    score +=
      getListingKind(
        listing
      ) === "food"
        ? 10
        : -5;
  }

  if (
    draft.outingTypeId ===
      "budget-night" &&
    getEstimatedCost(
      listing
    ) === 0
  ) {
    score += 10;
  }

  if (
    listing.rating &&
    listing.rating >= 4.5
  ) {
    score += 2;
  }

  if (
    listing.verification ===
      "official_source"
  ) {
    score += 3;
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
    draft.buildMethod ===
    "surprise"
  ) {
    score +=
      Math.random() * 5;
  }

  return {
    score,
    matchedInterests
  };
}

export function canAffordCandidate(
  currentCost: number,
  candidate: Candidate,
  budgetLimit: number | null
): boolean {
  return isWithinBudget(
    currentCost,
    candidate.estimatedCostCad,
    budgetLimit
  );
}

export function getStopReason(
  candidate: Candidate,
  draft: OutingDraft
): string {
  if (
    candidate.listing.type ===
    "event"
  ) {
    return "Happening during your outing window.";
  }

  if (
    draft.neighbourhoods.some(
      (neighbourhood) =>
        neighbourhoodMatchesPreference(
          candidate.listing.neighbourhood,
          neighbourhood
        )
    )
  ) {
    return "Keeps the route close to your preferred area.";
  }

  if (
    draft.startPoint &&
    estimateTravelMinutes(
      draft.startPoint,
      candidate.listing,
      draft.transportation
    ) <= 10
  ) {
    return "Close to where you are now.";
  }

  return "Fits the route timing and travel plan.";
}

export function createCandidate(
  listing: Listing,
  draft: OutingDraft,
  windowStart: number,
  windowEnd: number
): Candidate | null {
  if (
    !isOutingEligible(listing)
  ) {
    return null;
  }

  const kind =
    getListingKind(
      listing
    );

  if (
    draft.alcoholFree &&
    kind === "drinks"
  ) {
    return null;
  }

  if (
    matchesAnyTerm(
      listing,
      draft.avoidTerms
    )
  ) {
    return null;
  }

  const listingKey =
    `${listing.type}-${listing.id}`;

  if (
    draft.discoveryPreference === "new-only" &&
    listingKey !== draft.anchorListingKey &&
    isPreviouslyVisited(listing, draft)
  ) {
    return null;
  }

  const availability =
    listing.type === "event"
      ? getEventIntervals(
          listing,
          draft.date
        )
      : {
          intervals:
            getPlaceIntervals(
              listing,
              draft.date
            ),
          fixedStart:
            undefined
        };

  if (
    !availability ||
    !availability.intervals.some(
      (interval) =>
        intersectsWindow(
          interval,
          windowStart,
          windowEnd
        )
    )
  ) {
    return null;
  }

  const {
    score,
    matchedInterests
  } = scoreListing(
    listing,
    draft
  );

  return {
    listing,
    kind,
    score,
    intervals:
      availability.intervals,
    fixedStart:
      availability.fixedStart,
    estimatedCostCad:
      getEstimatedCost(
        listing
      ),
    matchedInterests
  };
}

export function getStopDuration(
  candidate: Candidate,
  draft: OutingDraft,
  start: number,
  windowEnd: number
): number | null {
  if (
    candidate.kind === "event"
  ) {
    const interval =
      candidate.intervals.find(
        (currentInterval) =>
          start >=
            currentInterval.start &&
          start <
            currentInterval.end
      );

    if (!interval) {
      return null;
    }

    const available =
      Math.min(
        interval.end - start,
        windowEnd - start,
        120
      );

    return available >= 45
      ? available
      : null;
  }

  if (
    draft.planningMode ===
      "solo" &&
    draft.soloPace ===
      "relaxed"
  ) {
    return 75;
  }

  if (
    draft.planningMode ===
      "solo" &&
    draft.soloPace ===
      "packed"
  ) {
    return 45;
  }

  return 60;
}

// Every listing that can be used in this window, best score first.
export function rankCandidates(
  listings: Listing[],
  draft: OutingDraft,
  windowStart: number,
  windowEnd: number
): Candidate[] {
  return listings
    .map((listing) =>
      createCandidate(
        listing,
        draft,
        windowStart,
        windowEnd
      )
    )
    .filter(
      (candidate): candidate is Candidate =>
        candidate !== null
    )
    .sort(
      (first, second) =>
        second.score - first.score
    );
}
