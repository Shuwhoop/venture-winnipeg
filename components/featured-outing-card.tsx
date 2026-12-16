"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import {
  getTodayInputValue,
  getWinnipegNowMinutes
} from "@/app/build-outing/builder-model";

import { trackBetaEvent } from "@/lib/beta/client";
import {
  formatFeaturedDates,
  type FeaturedOutingCard as FeaturedOuting
} from "@/lib/featured-outing";
import {
  buildFeaturedOutingPlan,
  FEATURED_OUTING_PLAN_KEY
} from "@/lib/outings/featured-plan";
import type { Listing } from "@/lib/types";

import styles from "./featured-outing-card.module.css";
import { ArrowIcon } from "@/components/arrow-icon";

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
  const router = useRouter();
  const [startError, setStartError] = useState("");
  const cardRef = useRef<HTMLElement>(null);
  const outingId = outing.id;
  const sponsored = Boolean(outing.sponsorName);

  // Counts a view once per page load, when at least half the card is on screen.
  useEffect(() => {
    const card = cardRef.current;

    if (!card || typeof IntersectionObserver === "undefined") {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) {
          return;
        }

        observer.disconnect();
        trackBetaEvent({
          eventName: "featured_outing_viewed",
          pagePath: window.location.pathname,
          properties: {
            source: "featured-outing",
            featuredOutingId: outingId,
            sponsored
          }
        });
      },
      { threshold: 0.5 }
    );

    observer.observe(card);
    return () => observer.disconnect();
  }, [outingId, sponsored]);

  // Opens the fixed stops on the results page (with times), where it can be
  // saved, shared and edited like any outing.
  function startOuting() {
    const plan = buildFeaturedOutingPlan(outing, {
      todayKey: getTodayInputValue(),
      nowMinutes: getWinnipegNowMinutes(),
      generatedAt: new Date().toISOString()
    });

    try {
      window.localStorage.setItem(FEATURED_OUTING_PLAN_KEY, JSON.stringify(plan));
    } catch {
      setStartError("Your browser couldn't open this outing. Allow site storage, then try again.");
      return;
    }

    trackBetaEvent({
      eventName: "outing_builder_opened",
      pagePath: window.location.pathname,
      properties: {
        source: "featured-outing",
        featuredOutingId: outing.id,
        sponsored: Boolean(outing.sponsorName)
      }
    });
    router.push("/build-outing/results?featured=1");
  }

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
    <article className={styles.card} ref={cardRef}>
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
                <span className={styles.arrow} aria-hidden="true">
                  <ArrowIcon />
                </span>
              </Link>
            </li>
          );
        })}
      </ol>

      <button type="button" className={styles.start} onClick={startOuting}>
        Start this outing
      </button>
      {startError ? (
        <p className={styles.error} role="alert">{startError}</p>
      ) : null}
    </article>
  );
}
