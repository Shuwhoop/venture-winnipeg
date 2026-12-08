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
// listing; Save sits on the photo as its own button.
export function ExploreResultRow({ listing }: { listing: Listing }) {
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
      </div>

      <div className={styles.resultSave}>
        <SaveButton listing={listing} />
      </div>
    </article>
  );
}
