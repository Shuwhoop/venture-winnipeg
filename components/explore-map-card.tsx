"use client";

import Link from "next/link";
import {
  LineIcon,
  type LineIconName
} from "@/components/line-icon";
import { SaveButton } from "@/components/save-button";
import { trackBetaEvent } from "@/lib/beta/client";
import {
  getListingProximity,
  type GeoPoint
} from "@/lib/explore-map-utils";
import type { Listing } from "@/lib/types";

import styles from "./explore-map-card.module.css";
import { ArrowIcon } from "@/components/arrow-icon";

type ExploreMapCardProps = {
  listing: Listing;
  index: number;
  total: number;
  // Low sheet: hide the bottom row so the map keeps more room.
  compact?: boolean;
  selected: boolean;
  userLocation: GeoPoint | null;
  onFocus: (listing: Listing) => void;
};

function Icon({ name }: { name: LineIconName }) {
  return <LineIcon name={name} className={styles.icon} />;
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
// list rows: photo, name, when/open status, area, price
// and distance. Tapping the card opens the listing; swiping moves the map
// to the next pin (handled by the rail in explore-experience).
export function ExploreMapCard({
  listing,
  index,
  total,
  compact = false,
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
      className={`${styles.card} ${selected ? styles.cardSelected : ""} ${
        compact ? styles.cardCompact : ""
      }`}
      data-listing-key={listingKey}
      aria-label={`${index + 1} of ${total}. ${listing.name}`}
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
          <b aria-hidden="true">
            <ArrowIcon />
          </b>
        </Link>
      </div>

      <div className={styles.save}>
        <SaveButton listing={listing} />
      </div>
    </article>
  );
}
