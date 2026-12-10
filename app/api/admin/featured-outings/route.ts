import {
  NextResponse
} from "next/server";

import {
  parseFeaturedOutingInput
} from "@/lib/admin/featured-outing-form";
import {
  findUnpublishedStops,
  saveFeaturedOuting
} from "@/lib/admin/featured-outings";
import {
  readProtectedJson
} from "@/lib/api/production-protection";
import { isSameOriginRequest } from "@/lib/api/same-origin";
import {
  getVentureAdmin
} from "@/lib/auth/admin";

export const dynamic =
  "force-dynamic";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function fail(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

// Creates a featured outing (no id) or replaces one (with id).
export async function POST(request: Request) {
  const admin = await getVentureAdmin();

  if (!admin) {
    return fail("Administrator access is required.", 401);
  }

  if (!isSameOriginRequest(request)) {
    return fail("The featured outing update came from an unexpected origin.", 403);
  }

  const bodyResult = await readProtectedJson(request, {
    maxBodyBytes: 32_000,
    invalidJsonMessage: "The featured outing form was not valid JSON."
  });

  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const body = bodyResult.value as Record<string, unknown> | null;
  const rawId = body?.id;
  const id =
    typeof rawId === "string" && rawId
      ? rawId
      : null;

  if (id && !UUID_PATTERN.test(id)) {
    return fail("The featured outing identifier is invalid.", 400);
  }

  const parsed = parseFeaturedOutingInput(body);

  if (!parsed.ok) {
    return fail(parsed.error, 400);
  }

  try {
    if (parsed.value.status === "published") {
      const hidden = await findUnpublishedStops(parsed.value.stops);

      if (hidden > 0) {
        return fail(
          `${hidden} ${hidden === 1 ? "stop is" : "stops are"} not published or already over. Publish the listing or swap the stop first.`,
          409
        );
      }
    }

    const savedId = await saveFeaturedOuting(id, parsed.value, admin.id);

    return NextResponse.json({
      ok: true,
      id: savedId,
      message: "Featured outing saved."
    });
  } catch (error) {
    const code = (error as { code?: string } | null)?.code;

    if (code === "P0002") {
      return fail("That featured outing could not be found.", 404);
    }

    if (code === "23503") {
      return fail("One of the stops no longer exists. Remove it and pick it again.", 400);
    }

    console.error("Featured outing could not be saved", error);
    return fail("The featured outing could not be saved. Try again.", 500);
  }
}
