import type {
  InventoryImportCommitResult,
  InventoryImportEntityType,
  InventoryImportPreview
} from "@/lib/admin/inventory-import-types";

type ImportRequest = {
  entityType: InventoryImportEntityType;
  filename: string;
  csvText: string;
  targetArea?: string | null;
  importSource?: string;
};

async function postJson<T>(
  url: string,
  body: ImportRequest,
  isExpected: (value: unknown) => value is T,
  fallbackError: string
): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });

  const result = (await response.json().catch(() => null)) as unknown;

  if (!response.ok || !isExpected(result)) {
    const message =
      result &&
      typeof result === "object" &&
      "error" in result &&
      typeof (result as { error?: unknown }).error === "string"
        ? (result as { error: string }).error
        : fallbackError;

    throw new Error(message);
  }

  return result;
}

function isPreview(value: unknown): value is InventoryImportPreview {
  return Boolean(value && typeof value === "object" && "rows" in value);
}

function isCommit(value: unknown): value is InventoryImportCommitResult {
  return Boolean(value && typeof value === "object" && "batchId" in value);
}

/** Dry run: validates rows against current inventory without saving. */
export function previewImport(
  body: ImportRequest
): Promise<InventoryImportPreview> {
  return postJson(
    "/api/admin/import/preview",
    body,
    isPreview,
    "Venture could not check this listing."
  );
}

/** Saves valid rows as drafts. */
export function commitImport(
  body: ImportRequest
): Promise<InventoryImportCommitResult> {
  return postJson(
    "/api/admin/import/commit",
    body,
    isCommit,
    "Venture could not save this listing."
  );
}
