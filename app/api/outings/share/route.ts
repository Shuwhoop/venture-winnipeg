import { NextResponse } from "next/server";

import {
  protectMutationRequest,
  unexpectedApiError
} from "@/lib/api/production-protection";

import {
  recordServerBetaEvent
} from "@/lib/beta/server";

import {
  getSupabaseAdminClient
} from "@/lib/supabase/admin";

import {
  getSupabaseServerClient
} from "@/lib/supabase/server";

import type {
  GeneratedOutingPlan
} from "@/lib/saved-outings";

import {
  parseOutingDraft,
  withoutStartPoint
} from "@/lib/outings/outing-draft";

import {
  getListingKey
} from "@/lib/outings/listing-match";

import {
  checkSharedPlan
} from "@/lib/outings/share-check";

import {
  ownAvatarPath
} from "@/lib/outings/group-collaboration";

import {
  getAllUpcomingEventListings
} from "@/lib/data/events";

import {
  getAllPublishedPlaceListings
} from "@/lib/data/places";
import {
  loadOutingListings,
  OUTING_LISTINGS_UNAVAILABLE
} from "@/lib/outings/outing-listings";

function isRecord(
  value: unknown
): value is Record<string, unknown> {
  return Boolean(
    value &&
    typeof value === "object" &&
    !Array.isArray(value)
  );
}

function isStringArray(
  value: unknown
): value is string[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) =>
        typeof item === "string"
    )
  );
}

function isGeneratedPlan(
  value: unknown
): value is GeneratedOutingPlan {
  if (!isRecord(value)) {
    return false;
  }

  if (
    typeof value.planId !== "string" ||
    typeof value.generatedAt !==
      "string" ||
    typeof value.title !== "string" ||
    typeof value.date !== "string" ||
    typeof value.requestedStartTime !==
      "string" ||
    typeof value.requestedDuration !==
      "string" ||
    typeof value.transportation !==
      "string" ||
    typeof value.alcoholFree !==
      "boolean" ||
    !Array.isArray(value.stops) ||
    !isStringArray(value.warnings) ||
    typeof value.candidateCount !==
      "number"
  ) {
    return false;
  }

  if (
    value.estimatedTotalCad !== null &&
    typeof value.estimatedTotalCad !==
      "number"
  ) {
    return false;
  }

  if (
    value.stops.length > 10
  ) {
    return false;
  }

  return value.stops.every(
    (stop) => {
      if (!isRecord(stop)) {
        return false;
      }

      const listing =
        stop.listing;

      return (
        typeof stop.order === "number" &&
        typeof stop.startTime ===
          "string" &&
        typeof stop.endTime ===
          "string" &&
        typeof stop.reason ===
          "string" &&
        isRecord(listing) &&
        typeof listing.id === "string" &&
        typeof listing.slug ===
          "string" &&
        typeof listing.name ===
          "string" &&
        (
          listing.type === "event" ||
          listing.type === "restaurant"
        )
      );
    }
  );
}

function getDurationMinutes(
  duration: string
): number {
  const match =
    duration.match(/\d+/);

  const hours =
    match
      ? Number(match[0])
      : 3;

  if (!Number.isFinite(hours)) {
    return 180;
  }

  return Math.min(
    Math.max(hours, 1),
    24
  ) * 60;
}

async function handleSharePost(
  request: Request
) {
  let rawBody: string;

  try {
    rawBody =
      await request.text();
  } catch {
    return NextResponse.json(
      {
        error:
          "The share request could not be read."
      },
      {
        status: 400
      }
    );
  }

  if (
    rawBody.length > 250_000
  ) {
    return NextResponse.json(
      {
        error:
          "The outing is too large to share."
      },
      {
        status: 413
      }
    );
  }

  let body: unknown;

  try {
    body =
      JSON.parse(rawBody);
  } catch {
    return NextResponse.json(
      {
        error:
          "The share request was not valid JSON."
      },
      {
        status: 400
      }
    );
  }

  if (!isRecord(body)) {
    return NextResponse.json(
      {
        error:
          "The share request is incomplete."
      },
      {
        status: 400
      }
    );
  }

  const draft =
    parseOutingDraft(body.draft);

  const sentPlan =
    isGeneratedPlan(body.plan)
      ? body.plan
      : null;

  if (!draft || !sentPlan) {
    return NextResponse.json(
      {
        error:
          "The outing information is incomplete or invalid."
      },
      {
        status: 400
      }
    );
  }

  /*
   * The plan comes from the browser: swap each stop for the real published
   * listing, so a share link can only ever show Venture's own data.
   */
  const listings =
    await loadOutingListings(
      getAllUpcomingEventListings,
      getAllPublishedPlaceListings
    );

  if (!listings) {
    return NextResponse.json(
      { error: OUTING_LISTINGS_UNAVAILABLE },
      { status: 503 }
    );
  }

  const {
    events: publishedEvents,
    places: publishedPlaces
  } = listings;

  const checked =
    checkSharedPlan(
      sentPlan,
      new Map(
        [
          ...publishedEvents,
          ...publishedPlaces
        ].map((listing) => [
          getListingKey(listing),
          listing
        ])
      )
    );

  if (!checked.ok) {
    return NextResponse.json(
      {
        error:
          checked.error
      },
      {
        status: 409
      }
    );
  }

  const plan =
    checked.plan;

  try {
    const supabase =
      getSupabaseAdminClient();

    let ownerId: string | null = null;
    let generatedPlan: Record<string, unknown> = plan;

    try {
      const auth = await getSupabaseServerClient();
      const authResult = await auth.auth.getUser();
      const user = authResult.data.user;

      if (user) {
        ownerId = user.id;

        if (draft.planningMode === "group") {
          const profileResult = await supabase
            .from("profiles")
            .select("display_name, avatar_path")
            .eq("id", user.id)
            .maybeSingle();

          const displayName =
            typeof profileResult.data?.display_name === "string"
              ? profileResult.data.display_name.trim().slice(0, 60)
              : "";

          generatedPlan = {
            ...plan,
            collaboration: {
              version: 2,
              members: [{
                userId: user.id,
                displayName:
                  displayName ||
                  user.email?.split("@")[0] ||
                  "Venture host",
                avatarPath: ownAvatarPath(
                  profileResult.data?.avatar_path,
                  user.id
                ),
                role: "host",
                rsvp: "going",
                joinedAt: new Date().toISOString()
              }],
              votes: [],
              vibes: [],
              lastBlendRemixAt: null
            }
          };
        }
      }
    } catch {
      /* Guest sharing remains available. */
    }

    const {
      data,
      error
    } =
      await supabase
        .from("outings")
        .insert({
          owner_id: ownerId,

          planning_mode:
            draft.planningMode,

          title:
            plan.title.slice(
              0,
              200
            ),

          city:
            "Winnipeg",

          timezone:
            "America/Winnipeg",

          duration_minutes:
            getDurationMinutes(
              draft.duration
            ),

          budget_cad:
            plan.estimatedTotalCad,

          builder_answers:
            withoutStartPoint(draft),

          generated_plan:
            generatedPlan,

          generator_version:
            "v1",

          visibility:
            "shared",

          status:
            "ready",

          shared_at:
            new Date().toISOString()
        })
        .select(
          "share_code"
        )
        .single();

    if (error) {
      console.error(
        "Could not create shared outing:",
        error
      );

      return NextResponse.json(
        {
          error:
            "Venture could not create the share link."
        },
        {
          status: 500
        }
      );
    }

    const shareCode =
      data?.share_code;

    if (
      typeof shareCode !== "string"
    ) {
      return NextResponse.json(
        {
          error:
            "The share link was not created correctly."
        },
        {
          status: 500
        }
      );
    }

    const origin =
      new URL(
        request.url
      ).origin;

    await recordServerBetaEvent({
      request,
      eventName: "outing_shared",
      pagePath: "/build-outing/results",
      properties: {
        shareCode,
        planId: plan.planId,
        planningMode: draft.planningMode,
        stopCount: plan.stops.length,
        estimatedTotalCad:
          plan.estimatedTotalCad,
        recommendationVersion:
          plan.recommendationVersion ||
          "route-score-v1"
      }
    });

    return NextResponse.json(
      {
        shareCode,

        shareUrl:
          `${origin}/outings/${shareCode}`
      },
      {
        headers: {
          "Cache-Control":
            "no-store"
        }
      }
    );
  } catch (error) {
    return unexpectedApiError(
      "outing-share",
      request,
      error,
      "Venture could not create the share link."
    );
  }
}

export async function POST(
  request: Request
) {
  const blocked = await protectMutationRequest(
    request,
    {
      scope: "outing-share",
      limit: 30,
      windowMs: 10 * 60 * 1000,
      maxBodyBytes: 250_000
    }
  );

  if (blocked) {
    return blocked;
  }

  try {
    return await handleSharePost(request);
  } catch (error) {
    return unexpectedApiError(
      "outing-share",
      request,
      error,
      "Venture could not share this outing right now."
    );
  }
}
