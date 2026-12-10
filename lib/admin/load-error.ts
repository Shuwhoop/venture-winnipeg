// Turns a failed admin data load into a short message an admin can read.
// Pure, no imports, so tests/load-error.test.mjs can load it directly.

export function describeLoadError(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message.slice(0, 300);
  }

  if (error && typeof error === "object") {
    const record = error as Record<string, unknown>;
    const parts = [record.code, record.message, record.details, record.hint]
      .filter((part): part is string => typeof part === "string" && part.length > 0);

    if (parts.length > 0) {
      return parts.join(" · ").slice(0, 300);
    }
  }

  if (typeof error === "string" && error) {
    return error.slice(0, 300);
  }

  return "Unknown error.";
}
