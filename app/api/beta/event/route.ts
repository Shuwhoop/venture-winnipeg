import {
  NextResponse
} from "next/server";

import { isTransientNetworkError } from "@/lib/network-errors";

import {
  cleanClientCreatedAt,
  cleanEventName,
  cleanEventProperties,
  cleanEventVersion,
  cleanPagePath,
  cleanSessionId,
  cleanVisitorId,
  getBetaEnvironment
} from "@/lib/beta/server";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { isSameOriginRequest } from "@/lib/api/same-origin";
import {
  consumeSharedRateLimit,
  getRequestAddress,
  rateLimitHeaders
} from "@/lib/server-rate-limit";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request
) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json(
      { error: "This analytics request was rejected." },
      { status: 403 }
    );
  }

  // Counted in the database, so every server shares one limit.
  const rateLimit = await consumeSharedRateLimit({
    key: `beta-event:${getRequestAddress(request)}`,
    limit: 240,
    windowMs: 60 * 60 * 1000
  });

  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Too many analytics requests." },
      { status: 429, headers: rateLimitHeaders(rateLimit) }
    );
  }

  let body: Record<string, unknown>;

  try {
    body =
      await request.json() as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: "The analytics request could not be read." },
      { status: 400 }
    );
  }

  if (
    typeof body.website === "string" &&
    body.website.trim()
  ) {
    return NextResponse.json({ ok: true });
  }

  const sessionId =
    cleanSessionId(body.sessionId);
  const visitorId =
    cleanVisitorId(body.visitorId);
  const eventName =
    cleanEventName(body.eventName);
  const pagePath =
    cleanPagePath(body.pagePath);

  if (!sessionId || !eventName || !pagePath) {
    return NextResponse.json(
      { error: "The analytics request is invalid." },
      { status: 400 }
    );
  }

  const supabase =
    getSupabaseAdminClient();

  const cleanedProperties =
    cleanEventProperties(body.properties);

  const expandedPayload = {
    session_id: sessionId,
    visitor_id: visitorId,
    event_name: eventName,
    page_path: pagePath,
    properties: {
      ...cleanedProperties,
      ingestEnvironment:
        getBetaEnvironment(),
      eventSource:
        cleanedProperties.eventSource ||
        "client"
    },
    client_created_at:
      cleanClientCreatedAt(body.clientCreatedAt),
    event_version:
      cleanEventVersion(body.eventVersion)
  };

  let { error } =
    await supabase
      .from("beta_events")
      .insert(expandedPayload);

  if (
    error &&
    (
      error.code === "42703" ||
      error.code === "PGRST204"
    )
  ) {
    const fallback =
      await supabase
        .from("beta_events")
        .insert({
          session_id: sessionId,
          event_name: eventName,
          page_path: pagePath,
          properties: {
            ...cleanedProperties,
            ingestEnvironment:
              getBetaEnvironment(),
            eventSource:
              cleanedProperties.eventSource ||
              "client"
          }
        });

    error = fallback.error;
  }

  if (error) {
    if (isTransientNetworkError(error)) {
      return NextResponse.json(
        {
          ok: true,
          recorded: false,
          offline: true
        },
        { status: 202 }
      );
    }

    console.error("Beta event insert failed", {
      code: error.code,
      message: error.message
    });

    return NextResponse.json(
      {
        error:
          error.code === "42P01"
            ? "Beta analytics has not been installed yet."
            : "Venture could not record this analytics event."
      },
      { status: 503 }
    );
  }

  return NextResponse.json({ ok: true });
}
