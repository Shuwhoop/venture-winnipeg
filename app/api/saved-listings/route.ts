import {
  NextResponse
} from "next/server";

import {
  protectMutationRequest,
  readProtectedJson
} from "@/lib/api/production-protection";

import {
  getPublishedEventListingBySlug
} from "@/lib/data/events";

import {
  getPublishedPlaceListingBySlug
} from "@/lib/data/places";

type SavedListingRequest = {
  slug?: string;
  type?: string;
};

type RequestBody = {
  items?: SavedListingRequest[];
};

const slugPattern =
  /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export async function POST(
  request: Request
) {
  // Reads only public listings, but each call can look up 100 of them,
  // so keep one visitor from hammering the database.
  const blocked = await protectMutationRequest(
    request,
    {
      scope: "saved-listings",
      limit: 60,
      windowMs: 10 * 60 * 1000,
      maxBodyBytes: 32_000,
      rateLimitMessage:
        "Saved listings were refreshed several times quickly. Try again in a moment."
    }
  );

  if (blocked) {
    return blocked;
  }

  try {
    const bodyResult = await readProtectedJson(
      request,
      {
        maxBodyBytes: 32_000,
        invalidJsonMessage:
          "Saved listings are invalid."
      }
    );

    if (!bodyResult.ok) {
      return bodyResult.response;
    }

    const body =
      (bodyResult.value ?? {}) as RequestBody;

    if (!Array.isArray(body.items)) {
      return NextResponse.json(
        {
          error:
            "Saved listings are invalid."
        },
        {
          status: 400
        }
      );
    }

    const validItems =
      body.items
        .filter((item) => {
          return (
            typeof item === "object" &&
            item !== null &&
            typeof item.slug ===
              "string" &&
            slugPattern.test(item.slug) &&
            (
              item.type === "event" ||
              item.type ===
                "restaurant"
            )
          );
        })
        .slice(0, 100);

    const listings =
      await Promise.all(
        validItems.map(
          async (item) => {
            if (
              item.type === "event"
            ) {
              return getPublishedEventListingBySlug(
                item.slug!
              );
            }

            return getPublishedPlaceListingBySlug(
              item.slug!
            );
          }
        )
      );

    return NextResponse.json({
      listings: listings.filter(
        (listing) => listing !== null
      )
    });
  } catch (error) {
    console.error(
      "Unable to load saved listings:",
      error
    );

    return NextResponse.json(
      {
        error:
          "Saved listings could not be loaded."
      },
      {
        status: 500
      }
    );
  }
}