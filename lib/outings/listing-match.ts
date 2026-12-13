// Listing matching helpers shared by the outing builder routes
// (build, add a stop, replace a stop). Pure (type-only imports) so tests
// can load it directly.

import type { OutingDraft, StopKind } from "@/lib/outings/outing-draft";
import type { Listing, VerificationStatus } from "@/lib/types";

const WINNIPEG_TIMEZONE = "America/Winnipeg";


export const trustedStatuses =
  new Set<VerificationStatus>([
    "official_source",
    "verified_venture",
    "verified_business"
  ]);

/*
 * Places marked closed stay published (their page says so) but must never
 * be put into an outing, even if they still have opening hours on file.
 */
export function isClosedPlace(
  listing: Pick<Listing, "openStatus">
): boolean {
  return (
    listing.openStatus === "temporarily_closed" ||
    listing.openStatus === "permanently_closed"
  );
}

/* Verified and not closed: safe to suggest in an outing. */
export function isOutingEligible(
  listing: Pick<Listing, "verification" | "openStatus">
): boolean {
  return (
    trustedStatuses.has(listing.verification) &&
    !isClosedPlace(listing)
  );
}

export const interestKeywords:
  Record<string, string[]> = {
    Food: [
      "food",
      "restaurant",
      "cafe",
      "bakery",
      "dessert",
      "market",
      "cuisine",
      "dining"
    ],

    "Live music": [
      "live music",
      "music",
      "concert",
      "band",
      "festival"
    ],

    "Date nights": [
      "date",
      "restaurant",
      "dining",
      "music",
      "theatre",
      "art",
      "dessert"
    ],

    Comedy: [
      "comedy",
      "comedian",
      "stand-up",
      "standup"
    ],

    Sports: [
      "sport",
      "sports",
      "hockey",
      "football",
      "soccer",
      "basketball",
      "game"
    ],

    Markets: [
      "market",
      "vendor",
      "shopping",
      "local goods"
    ],

    Arts: [
      "art",
      "arts",
      "gallery",
      "museum",
      "theatre",
      "theater",
      "anime",
      "cosplay"
    ],

    Gaming: [
      "gaming",
      "game",
      "tabletop",
      "esports",
      "anime",
      "cosplay"
    ],

    Nightlife: [
      "nightlife",
      "nightclub",
      "club",
      "bar",
      "cocktail",
      "late night"
    ],

    "Outdoor activities": [
      "outdoor",
      "park",
      "trail",
      "walking",
      "cycling",
      "festival"
    ]
  };

export function normalize(
  value: string
): string {
  return value
    .trim()
    .toLowerCase();
}

export function includesKeyword(
  text: string,
  keyword: string
): boolean {
  return text.includes(
    normalize(keyword)
  );
}

export function getListingText(
  listing: Listing
): string {
  return [
    listing.name,
    listing.category,
    listing.subtitle,
    listing.description,
    listing.neighbourhood,
    listing.venueName ?? "",
    listing.address ?? "",
    listing.placeType ?? "",
    listing.ageLabel ?? "",
    listing.indoorOutdoor ?? "",
    ...(listing.searchTerms ?? [])
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

export function getListingKey(
  listing: Listing
): string {
  return `${listing.type}-${listing.id}`;
}

export function isAlcoholFocused(
  listing: Listing
): boolean {
  const text =
    getListingText(listing);

  return (
    listing.placeType ===
      "bar_pub" ||
    listing.placeType ===
      "brewery" ||
    [
      "nightclub",
      "cocktail",
      "brewery",
      "bar",
      "nightlife"
    ].some(
      (keyword) =>
        text.includes(keyword)
    )
  );
}

export function getListingKind(
  listing: Listing
): StopKind {
  if (
    listing.type === "event"
  ) {
    return "event";
  }

  return isAlcoholFocused(
    listing
  )
    ? "drinks"
    : "food";
}

export function getEventOccurrenceKey(
  listing: Listing,
  fallbackDate: string
): string | null {
  if (listing.type !== "event") {
    return null;
  }

  if (!listing.startAt) {
    return `${listing.id}:${fallbackDate}`;
  }

  const parsed = new Date(listing.startAt);

  if (Number.isNaN(parsed.getTime())) {
    return `${listing.id}:${fallbackDate}`;
  }

  const timezone =
    listing.timezone || WINNIPEG_TIMEZONE;

  const parts = new Intl.DateTimeFormat(
    "en-CA",
    {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }
  ).formatToParts(parsed);

  const year = parts.find(
    (part) => part.type === "year"
  )?.value;
  const month = parts.find(
    (part) => part.type === "month"
  )?.value;
  const day = parts.find(
    (part) => part.type === "day"
  )?.value;

  return year && month && day
    ? `${listing.id}:${year}-${month}-${day}`
    : `${listing.id}:${fallbackDate}`;
}

export function isPreviouslyVisited(
  listing: Listing,
  draft: OutingDraft
) {
  const listingKey =
    `${listing.type}-${listing.id}`;

  if (listing.type === "restaurant") {
    return draft.visitedListingKeys.includes(
      listingKey
    );
  }

  const occurrenceKey =
    getEventOccurrenceKey(
      listing,
      draft.date
    );

  if (
    occurrenceKey &&
    draft.visitedEventOccurrenceKeys.includes(
      occurrenceKey
    )
  ) {
    return true;
  }

  return (
    draft.visitedEventOccurrenceKeys.length === 0 &&
    draft.visitedListingKeys.includes(listingKey)
  );
}

export function matchesAnyTerm(
  listing: Listing,
  terms: string[]
): boolean {
  if (
    terms.length ===
    0
  ) {
    return false;
  }

  const listingText =
    getListingText(
      listing
    );

  return terms.some(
    (term) =>
      listingText.includes(
        normalize(term)
      )
  );
}

export function getMatchedInterests(
  listing: Listing,
  interests: string[]
): string[] {
  const listingText =
    getListingText(listing);

  return interests.filter(
    (interest) => {
      const keywords =
        interestKeywords[
          interest
        ] ?? [interest];

      return keywords.some(
        (keyword) =>
          includesKeyword(
            listingText,
            keyword
          )
      );
    }
  );
}

export function formatMinutes(
  totalMinutes: number
): string {
  const normalizedMinutes =
    ((totalMinutes % 1440) +
      1440) %
    1440;

  const hour24 =
    Math.floor(
      normalizedMinutes / 60
    );

  const minute =
    normalizedMinutes % 60;

  const period =
    hour24 >= 12
      ? "PM"
      : "AM";

  const hour12 =
    hour24 % 12 || 12;

  return `${hour12}:${String(
    minute
  ).padStart(2, "0")} ${period}`;
}
