import { NextResponse } from "next/server";

import {
  protectMutationRequest,
  readProtectedJson,
  unexpectedApiError
} from "@/lib/api/production-protection";

import {
  validateOutingMutationShape
} from "@/lib/api/request-validation";

import {
  recordServerBetaEvent
} from "@/lib/beta/server";

import {
  decrementMix,
  getOutingStopKind,
  resolveRequestedStopCount,
  withOutingPlanMetrics
} from "@/lib/outing-plan-metrics";

import {
  repairOutingSchedule
} from "@/lib/outing-schedule-validation";

import {
  estimateTravelMinutes
} from "@/lib/outings/travel-estimate";

import type {
  GeneratedOutingPlan,
  GeneratedOutingStop
} from "@/lib/saved-outings";

type RemoveStopRequest = {
  draft: {
    transportation: string;
    partySize: number;
  };
  plan: GeneratedOutingPlan;
  stopOrder: number;
};

function parseRequest(
  value: unknown
): RemoveStopRequest | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const body = value as Record<string, unknown>;
  const draft = body.draft as
    | Record<string, unknown>
    | undefined;
  const plan = body.plan as
    | GeneratedOutingPlan
    | undefined;

  if (
    !draft ||
    typeof draft.transportation !== "string" ||
    !plan ||
    !Array.isArray(plan.stops) ||
    typeof body.stopOrder !== "number" ||
    !Number.isFinite(body.stopOrder)
  ) {
    return null;
  }

  const partySize =
    typeof draft.partySize === "number" &&
    Number.isFinite(draft.partySize)
      ? Math.min(
          12,
          Math.max(1, Math.round(draft.partySize))
        )
      : Math.max(1, plan.partySize ?? 1);

  return {
    draft: {
      transportation: draft.transportation,
      partySize
    },
    plan,
    stopOrder: Math.round(body.stopOrder)
  };
}

function rebuildTravel(
  stops: GeneratedOutingStop[],
  transportation: string
): GeneratedOutingStop[] {
  return stops.map((stop, index, allStops) => ({
    ...stop,
    order: index + 1,
    travelFromPreviousMinutes:
      index === 0
        ? null
        : estimateTravelMinutes(
            allStops[index - 1].listing,
            stop.listing,
            transportation
          )
  }));
}

async function handleRemoveStopPost(request: Request) {
  const bodyResult = await readProtectedJson(
    request,
    {
      maxBodyBytes: 300_000,
      invalidJsonMessage: "The remove-stop request was not valid JSON."
    }
  );

  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const body = bodyResult.value;
  const requestShape = validateOutingMutationShape(body);

  if (!requestShape.ok) {
    return NextResponse.json(
      { error: requestShape.error },
      { status: 400 }
    );
  }

  const parsed = parseRequest(body);

  if (!parsed) {
    return NextResponse.json(
      {
        error: "The remove-stop request was incomplete."
      },
      {
        status: 400
      }
    );
  }

  const {
    draft,
    plan,
    stopOrder
  } = parsed;

  if (plan.stops.length <= 1) {
    return NextResponse.json(
      {
        error: "An outing needs at least one stop."
      },
      {
        status: 400
      }
    );
  }

  const orderedStops = [...plan.stops].sort(
    (first, second) => first.order - second.order
  );

  const removedStop = orderedStops.find(
    (stop) => stop.order === stopOrder
  );

  if (!removedStop) {
    return NextResponse.json(
      {
        error: "That stop could not be found."
      },
      {
        status: 404
      }
    );
  }

  const updatedStops = rebuildTravel(
    orderedStops.filter(
      (stop) => stop.order !== stopOrder
    ),
    draft.transportation
  );

  const removedKind = getOutingStopKind(removedStop);
  const previousRequestedStopCount =
    resolveRequestedStopCount(plan);

  const requestedStopCount = Math.max(
    updatedStops.length,
    previousRequestedStopCount - 1
  );

  const requestedMix = decrementMix(
    plan.requestedMix,
    removedKind
  );

  const updatedPlan = repairOutingSchedule(
    withOutingPlanMetrics(
      {
        ...plan,
        generatedAt: new Date().toISOString(),
        requestedMix,
        stops: updatedStops
      },
      {
        requestedStopCount,
        requestedMix,
        partySize: draft.partySize
      }
    )
  );

  await recordServerBetaEvent({
    request,
    eventName: "outing_stop_removed",
    pagePath: "/build-outing/results",
    properties: {
      removedOrder: stopOrder,
      removedKind,
      removedListingKey:
        `${removedStop.listing.type}-${removedStop.listing.id}`,
      remainingStopCount: updatedStops.length,
      recommendationVersion:
        plan.recommendationVersion || "route-score-v1"
    }
  });

  return NextResponse.json({
    plan: updatedPlan,
    removedOrder: stopOrder,
    removedKind,
    removedListingName: removedStop.listing.name
  });
}

export async function POST(
  request: Request
) {
  const blocked = await protectMutationRequest(
    request,
    {
      scope: "outing-remove-stop",
      limit: 80,
      windowMs: 10 * 60 * 1000,
      maxBodyBytes: 300_000
    }
  );

  if (blocked) {
    return blocked;
  }

  try {
    return await handleRemoveStopPost(request);
  } catch (error) {
    return unexpectedApiError(
      "outing-remove-stop",
      request,
      error,
      "Venture could not remove that stop right now."
    );
  }
}
