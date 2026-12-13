// Checks an outing plan before it is saved behind a public share link.
// The plan comes from the browser, so each stop's listing is replaced with
// the published listing from the database (by type and id), and free text
// is trimmed to sensible lengths. A stop that is not a published listing
// stops the share. Pure (type-only imports) so tests can load it directly.

import type { GeneratedOutingPlan } from "@/lib/saved-outings";
import type { Listing } from "@/lib/types";

import { getListingKey } from "./listing-match.ts";

export const SHARE_TEXT_LIMITS = {
  title: 120,
  reason: 280,
  warning: 240,
  warnings: 10,
  term: 60,
  terms: 12
} as const;

export type ShareCheckResult =
  | { ok: true; plan: GeneratedOutingPlan }
  | { ok: false; error: string };

function trimText(value: string, limit: number): string {
  return value.trim().slice(0, limit);
}

function trimList(
  values: string[] | undefined,
  itemLimit: number,
  countLimit: number
): string[] | undefined {
  if (!Array.isArray(values)) {
    return values;
  }

  return values
    .filter((value) => typeof value === "string")
    .slice(0, countLimit)
    .map((value) => trimText(value, itemLimit));
}

export function checkSharedPlan(
  plan: GeneratedOutingPlan,
  publishedByKey: Map<string, Listing>
): ShareCheckResult {
  const stops = [];

  for (const stop of plan.stops) {
    const key = getListingKey(stop.listing);
    const published = publishedByKey.get(key);

    if (!published) {
      return {
        ok: false,
        error:
          "One of the stops is no longer a published Venture listing. Rebuild or swap that stop, then share again."
      };
    }

    stops.push({
      ...stop,
      reason: trimText(stop.reason, SHARE_TEXT_LIMITS.reason),
      listing: published
    });
  }

  const anchorKey = plan.anchorListingKey;
  const anchorListing =
    typeof anchorKey === "string"
      ? publishedByKey.get(anchorKey)
      : undefined;

  return {
    ok: true,
    plan: {
      ...plan,
      title: trimText(plan.title, SHARE_TEXT_LIMITS.title),
      warnings:
        trimList(
          plan.warnings,
          SHARE_TEXT_LIMITS.warning,
          SHARE_TEXT_LIMITS.warnings
        ) ?? [],
      mustIncludeTerms: trimList(
        plan.mustIncludeTerms,
        SHARE_TEXT_LIMITS.term,
        SHARE_TEXT_LIMITS.terms
      ),
      avoidTerms: trimList(
        plan.avoidTerms,
        SHARE_TEXT_LIMITS.term,
        SHARE_TEXT_LIMITS.terms
      ),
      ...(anchorKey !== undefined
        ? {
            anchorListingKey: anchorListing ? anchorKey : null,
            anchorListingName: anchorListing ? anchorListing.name : null
          }
        : {}),
      stops
    }
  };
}
