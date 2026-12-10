"use client";

import Link from "next/link";

import { trackBetaEvent } from "@/lib/beta/client";
import {
  formatFeaturedDates,
  type FeaturedOutingCard as FeaturedOuting
} from "@/lib/featured-outing";
import type { Listing } from "@/lib/types";

import styles from "./featured-outing-card.module.css";

// Same placeholder text the Today page hides.
const PLACEHOLDERS = new Set([
  "price unavailable",
  "hours not confirmed",
  "hours unknown",
  "unknown",
  "not confirmed",
  "unavailable"
]);

function isPlaceholder(value?: string | null) {
  return !value || PLACEHOLDERS.has(value.trim().toLowerCase());
}

function getStopLine(listing: Listing) {
  return [
    listing.neighbourhood,
    !isPlaceholder(listing.timeOrHours) ? listing.timeOrHours : null
  ]
    .filter(Boolean)
    .join(" · ");
}

export function FeaturedOutingCard({ outing }: { outing: FeaturedOuting }) {
  function trackStopOpen(listing: Listing, order: number) {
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
        source: "featured-outing",
        featuredOutingId: outing.id,
        sponsored: Boolean(outing.sponsorName),
        stopOrder: order
      }
    });
  }

  return (
    <article className={styles.card}>
      <header className={styles.header}>
        {outing.sponsorName ? (
          <p className={styles.sponsor}>Sponsored by {outing.sponsorName}</p>
        ) : null}
        <h3>{outing.title}</h3>
        <p className={styles.meta}>
          {formatFeaturedDates(outing.startsOn, outing.endsOn)} · {outing.stops.length} stops
        </p>
        {outing.description ? (
          <p className={styles.description}>{outing.description}</p>
        ) : null}
      </header>

      <ol className={styles.stops}>
        {outing.stops.map(({ listing, note }, index) => {
          const line = getStopLine(listing);

          return (
            <li key={`${listing.type}-${listing.id}`}>
              <Link
                className={styles.stop}
                href={`/listings/${listing.slug}`}
                onClick={() => trackStopOpen(listing, index + 1)}
              >
                <span className={styles.number} aria-hidden="true">{index + 1}</span>
                <span className={styles.stopCopy}>
                  <strong>{listing.name}</strong>
                  {line ? <span>{line}</span> : null}
                  {note ? <em>{note}</em> : null}
                </span>
                <span className={styles.arrow} aria-hidden="true">→</span>
              </Link>
            </li>
          );
        })}
      </ol>
    </article>
  );
}
