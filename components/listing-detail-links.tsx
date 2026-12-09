"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import { trackBetaEvent } from "@/lib/beta/client";
import type { Listing } from "@/lib/types";

function track(
  eventName: "listing_directions_opened" | "outing_builder_opened",
  listing: Listing
) {
  trackBetaEvent({
    eventName,
    pagePath: window.location.pathname,
    properties: {
      listingId: listing.id,
      listingSlug: listing.slug,
      listingType: listing.type,
      listingName: listing.name,
      source: "listing-detail"
    }
  });
}

/** Google Maps directions, counted in beta analytics. */
export function ListingDirectionsLink({
  listing,
  href,
  className,
  children
}: {
  listing: Listing;
  href: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <a
      className={className}
      href={href}
      target="_blank"
      rel="noreferrer"
      onClick={() => track("listing_directions_opened", listing)}
    >
      {children}
    </a>
  );
}

/** Opens the outing builder with this listing as a stop. */
export function ListingPlanLink({
  listing,
  className,
  children
}: {
  listing: Listing;
  className?: string;
  children: ReactNode;
}) {
  const listingKey = `${listing.type}-${listing.id}`;

  return (
    <Link
      className={className}
      href={`/build-outing?anchor=${encodeURIComponent(listingKey)}`}
      onClick={() => track("outing_builder_opened", listing)}
    >
      {children}
    </Link>
  );
}
