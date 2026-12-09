import { NextResponse } from "next/server";

import { commitInventoryImport } from "@/lib/admin/inventory-import";
import type { InventoryImportEntityType } from "@/lib/admin/inventory-import-types";
import { getVentureAdmin } from "@/lib/auth/admin";
import { isSameOriginRequest } from "@/lib/api/same-origin";

export const dynamic = "force-dynamic";

function parseEntityType(value: unknown): InventoryImportEntityType | null {
  return value === "place" || value === "event" ? value : null;
}

export async function POST(request: Request) {
  const admin = await getVentureAdmin();

  if (!admin) {
    return NextResponse.json(
      { error: "Administrator access is required." },
      { status: 401 }
    );
  }

  if (!isSameOriginRequest(request)) {
    return NextResponse.json(
      { error: "The import request did not come from Venture." },
      { status: 403 }
    );
  }

  let body: Record<string, unknown>;

  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: "The import request could not be read." },
      { status: 400 }
    );
  }

  const entityType = parseEntityType(body.entityType);
  const filename =
    typeof body.filename === "string"
      ? body.filename.trim().slice(0, 250)
      : "venture-import.csv";
  const csvText = typeof body.csvText === "string" ? body.csvText : "";
  const targetArea =
    typeof body.targetArea === "string"
      ? body.targetArea.trim().slice(0, 160) || null
      : null;
  const importSource =
    typeof body.importSource === "string"
      ? body.importSource.trim().slice(0, 160) || "csv_inventory_import"
      : "csv_inventory_import";

  if (!entityType || !csvText.trim()) {
    return NextResponse.json(
      { error: "The import type and CSV file are required." },
      { status: 400 }
    );
  }

  try {
    const result = await commitInventoryImport({
      admin,
      entityType,
      filename,
      csvText,
      targetArea,
      importSource
    });

    return NextResponse.json(result, {
      headers: {
        "Cache-Control": "private, no-store"
      }
    });
  } catch (error) {
    console.error("Inventory import commit failed", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Venture could not complete this import."
      },
      { status: 500 }
    );
  }
}
