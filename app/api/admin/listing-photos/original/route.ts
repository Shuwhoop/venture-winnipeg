import { NextResponse } from "next/server";

import { getVentureAdmin } from "@/lib/auth/admin";
import { createListingOriginalUploadUrl } from "@/lib/media/listing-photo-server";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store" };

function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  return !origin || origin === new URL(request.url).origin;
}

// Gives the admin browser a one-time link to upload a full-size original
// straight to private storage.
export async function POST(request: Request) {
  const admin = await getVentureAdmin();

  if (!admin) {
    return NextResponse.json(
      { error: "Administrator access is required." },
      { status: 401, headers: NO_STORE }
    );
  }

  if (!sameOrigin(request)) {
    return NextResponse.json(
      { error: "The request came from an unexpected origin." },
      { status: 403, headers: NO_STORE }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: "The request could not be read." },
      { status: 400, headers: NO_STORE }
    );
  }

  const entityType = body.entityType;
  const entityId = typeof body.entityId === "string" ? body.entityId.trim() : "";

  if (
    (entityType !== "place" && entityType !== "event") ||
    !/^[0-9a-f-]{8,64}$/i.test(entityId)
  ) {
    return NextResponse.json(
      { error: "The listing is invalid." },
      { status: 400, headers: NO_STORE }
    );
  }

  try {
    const upload = await createListingOriginalUploadUrl({
      entityType,
      entityId,
      mimeType: typeof body.mimeType === "string" ? body.mimeType : "",
      size: Number(body.size)
    });

    return NextResponse.json({ ok: true, ...upload }, { headers: NO_STORE });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Could not prepare the upload."
      },
      { status: 400, headers: NO_STORE }
    );
  }
}
