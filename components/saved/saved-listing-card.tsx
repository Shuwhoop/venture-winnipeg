"use client";

import Link from "next/link";

import type { CSSProperties } from "react";

import type { Listing } from "@/lib/types";

import styles from "@/app/saved/saved-v1.module.css";
import { ArrowIcon } from "@/components/arrow-icon";

type SavedListingCardProps = {
  listing: Listing;
  onRemove: (listing: Listing) => void;
};

function FilledHeartIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z" />
    </svg>
  );
}

// Same look as the Today page's "Worth checking out" cards: photo on top,
// category, name, one detail line. The filled heart removes the save.
export function SavedListingCard({
  listing,
  onRemove
}: SavedListingCardProps) {
  const imageStyle: CSSProperties | undefined = listing.imageUrl
    ? {
        backgroundImage: `url("${listing.imageUrl.replaceAll('"', "%22")}")`
      }
    : undefined;

  const anchorKey = `${listing.type}-${listing.id}`;
  const detail =
    listing.type === "event"
      ? listing.timeOrHours
      : listing.neighbourhood;

  return (
    <article className={styles.savedCard}>
      <Link
        className={styles.savedCardLink}
        href={`/listings/${listing.slug}`}
        aria-label={`View ${listing.name}`}
      />

      <div
        className={`listing-image ${listing.imageClass} ${styles.savedCardImage}`}
        style={imageStyle}
      >
        <button
          className={styles.heartButton}
          type="button"
          aria-label={`Remove ${listing.name} from Saved`}
          title="Remove from Saved"
          onClick={() => onRemove(listing)}
        >
          <FilledHeartIcon />
        </button>
      </div>

      <div className={styles.savedCardCopy}>
        <span>{listing.type === "event" ? "Event" : listing.category}</span>
        <h3>{listing.name}</h3>
        <p>{detail}</p>
        <Link
          className={styles.planAround}
          href={`/build-outing?anchor=${encodeURIComponent(anchorKey)}`}
        >
          Plan around it <ArrowIcon />
        </Link>
      </div>
    </article>
  );
}
