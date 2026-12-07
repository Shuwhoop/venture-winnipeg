"use client";

import Link from "next/link";
import type React from "react";

import { SaveButton } from "@/components/save-button";
import { trackBetaEvent } from "@/lib/beta/client";
import {
  getListingProximity,
  type GeoPoint
} from "@/lib/explore-map-utils";
import type { Listing } from "@/lib/types";

import styles from "./explore-map-card.module.css";

type ExploreMapCardProps = {
  listing: Listing;
  index: number;
  selected: boolean;
  userLocation: GeoPoint | null;
  onFocus: (listing: Listing) => void;
};

type IconName = "clock" | "calendar" | "pin" | "walk" | "route";

// Small line icons that share one stroke style.
function Icon({ name }: { name: IconName }) {
  const paths: Record<IconName, React.ReactNode> = {
    clock: (
      <>
        <circle cx="10" cy="10" r="6.5" />
        <path d="M10 6.5v3.8l2.6 1.6" />
      </>
    ),
    calendar: (
      <>
        <rect x="3.5" y="4.5" width="13" height="12" rx="2.5" />
        <path d="M3.5 8.5h13M7 3v3M13 3v3" />
      </>
    ),
    pin: (
      <>
        <path d="M10 17s5-4.6 5-8.6a5 5 0 0 0-10 0C5 12.4 10 17 10 17Z" />
        <circle cx="10" cy="8.4" r="1.8" />
      </>
    ),
    walk: (
      <>
        <circle cx="11" cy="3.8" r="1.5" />
        <path d="m9.5 7-2 3 2.5 1.5L9 17M9.5 7l2.5 1 1.5 2.5M8 10.8 6 16" />
      </>
    ),
    route: (
      <>
        <circle cx="5" cy="15" r="2" />
        <circle cx="15" cy="5" r="2" />
        <path d="M7 15h5.5a2.5 2.5 0 0 0 0-5h-5a2.5 2.5 0 0 1 0-5H13" />
      </>
    )
  };

  return (
    <svg className={styles.icon} viewBox="0 0 20 20" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

function isKnown(value?: string | null) {
  if (!value) {
    return false;
  }
  const normalized = value.trim().toLowerCase();
  return (
    normalized !== "" &&
    !normalized.includes("unavailable") &&
    !normalized.includes("not confirmed") &&
    !normalized.includes("unknown")
  );
}

// One compact card in the Explore map's swipeable row, same family as the
// list rows: photo with the pin number, name, when/open status, area, price
// and distance. Tapping the card opens the listing; swiping moves the map
// to the next pin (handled by the rail in explore-experience).
export function ExploreMapCard({
  listing,
  index,
  selected,
  userLocation,
  onFocus
}: ExploreMapCardProps) {
  const isEvent = listing.type === "event";
  const listingKey = `${listing.type}-${listing.id}`;
  const proximity = getListingProximity(listing, userLocation);
  const imageUrl = listing.imageUrl?.trim();

  const status = isEvent
    ? isKnown(listing.timeOrHours)
      ? listing.timeOrHours
      : null
    : listing.isOpenNow === true
      ? "Open now"
      : listing.isOpenNow === false
        ? "Closed now"
        : null;
  const statusTone = isEvent
    ? styles.statusEvent
    : listing.isOpenNow === true
      ? styles.statusOpen
      : styles.statusClosed;

  const where = isEvent
    ? listing.venueName || listing.neighbourhood
    : listing.neighbourhood;
  const price = isKnown(listing.price) ? listing.price : null;
  const distance = proximity
    ? [proximity.distanceLabel, proximity.travelLabel].filter(Boolean).join(" · ")
    : null;

  return (
    <article
      className={`${styles.card} ${selected ? styles.cardSelected : ""}`}
      data-listing-key={listingKey}
      aria-label={`${index + 1}. ${listing.name}`}
      onFocus={() => {
        if (!selected) {
          onFocus(listing);
        }
      }}
    >
      <Link
        className={styles.cardLink}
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
              source: "explore-map-card"
            }
          });
        }}
      />

      <div
        className={`${styles.thumb} ${imageUrl ? "" : styles.thumbEmpty}`}
        style={
          imageUrl
            ? { backgroundImage: `url("${imageUrl.replace(/["\\\n\r]/g, "")}")` }
            : undefined
        }
        aria-hidden="true"
      >
        {imageUrl ? null : listing.category.trim().charAt(0).toUpperCase()}
        <span
          className={`${styles.pin} ${isEvent ? styles.pinEvent : ""}`}
        >
          {index + 1}
        </span>
      </div>

      <div className={styles.text}>
        <span className={styles.category}>
          {isEvent ? `Event · ${listing.category}` : listing.category}
        </span>
        <h3>{listing.name}</h3>
        {status ? (
          <p className={`${styles.status} ${statusTone}`}>
            <Icon name={isEvent ? "calendar" : "clock"} />
            <span>{status}</span>
          </p>
        ) : null}
        {where || price ? (
          <p className={styles.details}>
            <Icon name="pin" />
            <span>{[where, price].filter(Boolean).join(" · ")}</span>
          </p>
        ) : null}
      </div>

      <div className={styles.footer}>
        {distance ? (
          <small className={styles.distance}>
            <Icon name="walk" />
            {distance}
          </small>
        ) : (
          <span />
        )}
        <Link
          className={styles.planAround}
          href={`/build-outing?anchor=${encodeURIComponent(listingKey)}`}
          onClick={() => {
            trackBetaEvent({
              eventName: "outing_builder_opened",
              pagePath: window.location.pathname,
              properties: {
                listingId: listing.id,
                listingSlug: listing.slug,
                listingType: listing.type,
                listingName: listing.name,
                source: "explore-map-card"
              }
            });
          }}
        >
          <Icon name="route" />
          Plan around it
          <b aria-hidden="true">→</b>
        </Link>
      </div>

      <div className={styles.save}>
        <SaveButton listing={listing} />
      </div>
    </article>
  );
}
