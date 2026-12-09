"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useState } from "react";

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

/** Back to wherever the visitor came from inside Venture, else Explore. */
export function ListingBackButton({
  className
}: {
  className?: string;
}) {
  const router = useRouter();

  return (
    <button
      type="button"
      className={className}
      aria-label="Back"
      onClick={() => {
        const cameFromVenture =
          document.referrer.startsWith(window.location.origin);

        if (cameFromVenture && window.history.length > 1) {
          router.back();
        } else {
          router.push("/explore");
        }
      }}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M15 18l-6-6 6-6" />
      </svg>
    </button>
  );
}

/** Short description with a More / Less toggle for the full one. */
export function ListingAbout({
  short,
  full,
  className,
  toggleClassName
}: {
  short: string;
  full: string | null;
  className?: string;
  toggleClassName?: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const extra = full && full.trim() !== short.trim() ? full : null;

  return (
    <div className={className}>
      <p>
        {short}
        {extra && !expanded ? (
          <>
            {" "}
            <button type="button" className={toggleClassName} aria-expanded={false} onClick={() => setExpanded(true)}>
              More
            </button>
          </>
        ) : null}
      </p>
      {extra && expanded ? (
        <p>
          {extra}{" "}
          <button type="button" className={toggleClassName} aria-expanded onClick={() => setExpanded(false)}>
            Less
          </button>
        </p>
      ) : null}
    </div>
  );
}
