"use client";

import Link from "next/link";

import { SaveButton } from "@/components/save-button";
import { trackBetaEvent } from "@/lib/beta/client";
import type { Listing } from "@/lib/types";

import styles from "@/app/explore/explore.module.css";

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

// One Explore result as a photo card. Tapping anywhere on the card opens the
// listing; Save sits on the photo and "Show on map" under the text.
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
  const isOpen = !isEvent && listing.isOpenNow === true;

  return (
    <article
      className={`${styles.resultRow} ${
        listing.imageUrl ? "" : styles.resultRowNoPhoto
      }`}
    >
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

      {/* No photo: no placeholder block, the card is text only. */}
      {listing.imageUrl ? (
        <div
          className={`listing-image ${listing.imageClass} ${styles.resultThumb}`}
          style={{
            backgroundImage: `url("${listing.imageUrl.replaceAll('"', "%22")}")`
          }}
          aria-hidden="true"
        />
      ) : null}

      <div className={styles.resultText}>
        <span className={styles.resultCategory}>
          {isEvent ? `Event · ${listing.category}` : listing.category}
        </span>
        <h3>{listing.name}</h3>
        <p>
          {isOpen ? (
            <>
              <span className={styles.resultOpen}>
                <span aria-hidden="true">● </span>
                Open now
              </span>
              {listing.neighbourhood ? ` · ${listing.neighbourhood}` : null}
            </>
          ) : (
            whereOrWhen
          )}
          {secondLine ? ` · ${secondLine}` : null}
        </p>
        <button
          type="button"
          className={styles.resultMapLink}
          onClick={() => onShowOnMap(listing)}
          aria-label={`Show ${listing.name} on the map`}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14" />
          </svg>
          Show on map
        </button>
      </div>

      <div className={styles.resultSave}>
        <SaveButton listing={listing} />
      </div>
    </article>
  );
}
