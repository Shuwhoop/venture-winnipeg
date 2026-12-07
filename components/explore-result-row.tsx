"use client";

import Link from "next/link";

import { SaveButton } from "@/components/save-button";
import { trackBetaEvent } from "@/lib/beta/client";
import type { Listing } from "@/lib/types";

import styles from "@/app/explore/explore.module.css";

const TRUSTED = new Set<Listing["verification"]>([
  "official_source",
  "verified_venture",
  "verified_business"
]);

function isKnown(value?: string | null) {
  if (!value) {
    return false;
  }
  const normalized = value.trim().toLowerCase();
  return (
    normalized !== "" &&
    !normalized.includes("unavailable") &&
    !normalized.includes("not confirmed") &&
    normalized !== "unknown"
  );
}

// One Explore result in the app's card style (same family as the Today and
// Saved cards). Tapping the card opens the listing; "Map" shows it on the map.
export function ExploreResultRow({
  listing,
  onShowOnMap
}: {
  listing: Listing;
  onShowOnMap: (listing: Listing) => void;
}) {
  const isEvent = listing.type === "event";
  const whereOrWhen = isEvent
    ? listing.timeOrHours
    : [
        listing.isOpenNow === true
          ? "Open now"
          : listing.isOpenNow === false
            ? "Closed now"
            : null,
        listing.neighbourhood
      ]
        .filter(Boolean)
        .join(" · ");
  const secondLine = [
    isEvent ? listing.distance || listing.neighbourhood : null,
    isKnown(listing.price) ? listing.price : null
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <article className={styles.resultRow}>
      <Link
        className={styles.resultRowLink}
        href={`/listings/${listing.slug}`}
        aria-label={`View ${listing.name}`}
        onClick={() => {
          trackBetaEvent({
            eventName: "listing_card_selected",
            pagePath: window.location.pathname,
            properties: {
              listingId: listing.id,
              listingSlug: listing.slug,
              listingType: listing.type,
              listingName: listing.name,
              category: listing.category,
              neighbourhood: listing.neighbourhood,
              source: "explore-list"
            }
          });
        }}
      />

      <div
        className={`listing-image ${listing.imageClass} ${styles.resultThumb}`}
        style={
          listing.imageUrl
            ? {
                backgroundImage: `url("${listing.imageUrl.replaceAll('"', "%22")}")`
              }
            : undefined
        }
        aria-hidden="true"
      />

      <div className={styles.resultText}>
        <span className={styles.resultCategory}>
          {isEvent ? `Event · ${listing.category}` : listing.category}
        </span>
        <h3>{listing.name}</h3>
        <p>{whereOrWhen}</p>
        {secondLine ? <p>{secondLine}</p> : null}
        <div className={styles.resultFooter}>
          {TRUSTED.has(listing.verification) ? (
            <small className={styles.resultTrust}>✓ Checked</small>
          ) : (
            <small className={styles.resultUnverified}>Not yet checked</small>
          )}
          <button
            type="button"
            className={styles.resultMapButton}
            onClick={() => onShowOnMap(listing)}
          >
            Map
          </button>
        </div>
      </div>

      <div className={styles.resultSave}>
        <SaveButton listing={listing} />
      </div>
    </article>
  );
}
