"use client";

/* Listing page: "Been here?" then a one-tap reaction (Dec 2026).
   Marking a saved place as Been moves it from Want to go to Been. */

import Link from "next/link";
import { useEffect, useState } from "react";

import { computeBadges, newlyEarned } from "@/lib/badges";
import {
  beenEntries,
  VISIT_REACTIONS,
  type VisitReaction
} from "@/lib/been-list";
import { trackBetaEvent } from "@/lib/beta/client";
import {
  isListingSaved,
  removeSavedListing,
  toggleSavedListing
} from "@/lib/saved-listings";
import type { Listing } from "@/lib/types";
import {
  addVisit,
  getVisitHistory,
  isListingVisited,
  removeLatestVisitForListing,
  setLatestVisitReaction,
  VISIT_HISTORY_EVENT,
  visitListingKey
} from "@/lib/visit-history";
import { POPULAR_WINNIPEG_NEIGHBOURHOODS } from "@/lib/winnipeg-neighbourhoods";

import styles from "./been-here-button.module.css";

function readState(listing: Listing) {
  const key = visitListingKey(listing);
  const entry = beenEntries(getVisitHistory()).find(
    (item) => item.latest.listingKey === key
  );

  return {
    visited: isListingVisited(listing),
    count: entry?.count ?? 0,
    reaction: entry?.reaction ?? null
  };
}

function badgesNow() {
  return computeBadges(getVisitHistory(), POPULAR_WINNIPEG_NEIGHBOURHOODS);
}

export function BeenHereButton({ listing }: { listing: Listing }) {
  const [state, setState] = useState<{
    visited: boolean;
    count: number;
    reaction: VisitReaction | null;
  } | null>(null);
  const [movedFromSaved, setMovedFromSaved] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const refresh = () => setState(readState(listing));

    refresh();
    window.addEventListener(VISIT_HISTORY_EVENT, refresh);
    window.addEventListener("storage", refresh);

    return () => {
      window.removeEventListener(VISIT_HISTORY_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [listing]);

  const isEvent = listing.type === "event";

  function track(
    eventName: "visit_logged" | "visit_removed",
    extra: Record<string, string> = {}
  ) {
    trackBetaEvent({
      eventName,
      pagePath: window.location.pathname,
      properties: {
        listingId: listing.id,
        listingSlug: listing.slug,
        listingType: listing.type,
        listingName: listing.name,
        ...extra
      }
    });
  }

  function markBeen() {
    const before = badgesNow();

    addVisit(listing, { source: "manual" });

    const wasSaved = isListingSaved(listing);

    if (wasSaved) removeSavedListing(listing);
    setMovedFromSaved(wasSaved);

    const earned = newlyEarned(before, badgesNow());

    setMessage(
      earned.length > 0
        ? `New badge: ${earned.map((badge) => badge.title).join(", ")}`
        : wasSaved
          ? "Moved from Want to go to Been."
          : "Added to Been."
    );
    track("visit_logged", { source: "manual" });
  }

  function undo() {
    removeLatestVisitForListing(listing);

    if (movedFromSaved && !isListingSaved(listing)) {
      toggleSavedListing(listing);
    }

    setMovedFromSaved(false);
    setMessage("");
    track("visit_removed");
  }

  function react(value: VisitReaction) {
    const option = VISIT_REACTIONS.find((item) => item.value === value);

    if (!option) return;

    const before = badgesNow();

    setLatestVisitReaction(visitListingKey(listing), {
      personalRating: option.rating,
      wouldReturn: option.wouldReturn
    });

    const earned = newlyEarned(before, badgesNow());

    setMessage(
      earned.length > 0
        ? `New badge: ${earned.map((badge) => badge.title).join(", ")}`
        : "Thanks, noted."
    );
  }

  if (!state) {
    return <div className={styles.placeholder} aria-hidden="true" />;
  }

  if (!state.visited) {
    return (
      <div className={styles.card}>
        <button type="button" className={styles.beenButton} onClick={markBeen}>
          <span className={styles.check} aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <path d="m5 12.5 4.5 4.5L19 7.5" />
            </svg>
          </span>
          <span className={styles.copy}>
            <strong>{isEvent ? "Went to this?" : "Been here?"}</strong>
            <small>Add it to your Been list</small>
          </span>
        </button>
      </div>
    );
  }

  return (
    <div className={`${styles.card} ${styles.cardDone}`}>
      <div className={styles.doneTop}>
        <span className={`${styles.check} ${styles.checkDone}`} aria-hidden="true">
          <svg viewBox="0 0 24 24">
            <path d="m5 12.5 4.5 4.5L19 7.5" />
          </svg>
        </span>
        <span className={styles.copy}>
          <strong>
            {isEvent ? "You went" : "You've been here"}
            {state.count > 1 ? ` · ${state.count} times` : ""}
          </strong>
          <small>{state.reaction ? "Your take" : "How was it?"}</small>
        </span>
        <button type="button" className={styles.undo} onClick={undo}>
          {movedFromSaved ? "Undo" : "Remove"}
        </button>
      </div>

      <div className={styles.reactions} role="group" aria-label="How was it?">
        {VISIT_REACTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            className={`${styles.reaction} ${
              state.reaction === option.value ? styles.reactionActive : ""
            }`}
            aria-pressed={state.reaction === option.value}
            onClick={() => react(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>

      {message ? (
        <p className={styles.message} role="status">
          {message}{" "}
          {message.startsWith("New badge") ? (
            <Link href="/profile#badges">See badges</Link>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}
