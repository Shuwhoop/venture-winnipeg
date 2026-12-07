"use client";

import Link from "next/link";

import {
  LineIcon
} from "@/components/line-icon";

import {
  SaveButton
} from "@/components/save-button";

import {
  trackBetaEvent
} from "@/lib/beta/client";

import type {
  Listing
} from "@/lib/types";

type ListingCardProps = {
  listing: Listing;
  selected?: boolean;
  onSelect?: (listing: Listing) => void;
  mapIndex?: number;
};

export function ListingCard({
  listing,
  selected = false,
  onSelect,
  mapIndex
}: ListingCardProps) {
  return (
    <article
      className={`listing-card ${
        selected ? "is-selected" : ""
      }`}
    >
      {typeof mapIndex === "number" ? (
        <span
          className="listing-map-number"
          aria-label={`Map marker ${mapIndex + 1}`}
        >
          {mapIndex + 1}
        </span>
      ) : null}

      {onSelect ? (
        <button
          className="listing-card-link listing-card-map-target"
          type="button"
          aria-label={`Show ${listing.name} on the map`}
          aria-pressed={selected}
          onClick={() => {
            trackBetaEvent({
              eventName: "listing_map_selected",
              pagePath: window.location.pathname,
              properties: {
                listingId: listing.id,
                listingSlug: listing.slug,
                listingType: listing.type,
                listingName: listing.name,
                category: listing.category,
                neighbourhood: listing.neighbourhood
              }
            });

            onSelect(listing);
          }}
        />
      ) : (
        <Link
          className="listing-card-link"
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
                source: "listing-card"
              }
            });
          }}
        />
      )}

      <div
        className={`listing-image ${listing.imageClass}`}
        style={
          listing.imageUrl
            ? {
                backgroundImage: `linear-gradient(180deg, rgba(20, 16, 18, 0.06), rgba(20, 16, 18, 0.34)), url("${listing.imageUrl.replaceAll('"', '%22')}")`
              }
            : undefined
        }
      >
        <span
          className={`status-badge ${listing.statusTone}`}
        >
          {listing.statusLabel}
        </span>

        <SaveButton listing={listing} />
      </div>

      <div className="listing-body">
        <h3>{listing.name}</h3>

        <p>{listing.subtitle}</p>

        <div className="listing-meta">
          {listing.timeOrHours ? (
            <span>
              <LineIcon
                name={listing.type === "event" ? "calendar" : "clock"}
                className="listing-meta-icon"
              />
              {listing.timeOrHours}
            </span>
          ) : (
            <span />
          )}
          {listing.distance ? (
            <span>
              <LineIcon name="walk" className="listing-meta-icon" />
              {listing.distance}
            </span>
          ) : null}
        </div>

        <div className="listing-footer">
          <strong>
            {listing.rating
              ? `${listing.rating} ★ Google Maps`
              : listing.price}
          </strong>
        </div>

        {onSelect ? (
          <div className="listing-card-actions">
            <span>
              {selected
                ? "Shown on map"
                : "Show on map"}
            </span>

            <Link
              className="listing-card-view-link"
              href={`/listings/${listing.slug}`}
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
                    source: "map-card"
                  }
                });
              }}
            >
              View details
            </Link>
          </div>
        ) : null}
      </div>
    </article>
  );
}