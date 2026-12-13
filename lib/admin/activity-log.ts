// Turns audit_log rows into plain words for the admin Activity page.
// Pure: no database access, so tests can import it directly.

export type ActivityFilter = "all" | "place" | "event" | "import";

export const ACTIVITY_FILTERS: readonly (readonly [ActivityFilter, string])[] = [
  ["all", "Everything"],
  ["place", "Places"],
  ["event", "Events"],
  ["import", "Imports"]
];

const ACTION_LABELS: Record<string, string> = {
  admin_listing_update: "Edited",
  admin_listing_hide: "Hidden",
  admin_listing_restore: "Moved back to draft",
  admin_listing_publish: "Published",
  admin_listing_set_area: "Area changed",
  admin_listing_verify: "Checked and verified",
  admin_listing_verify_publish: "Verified and published",
  admin_submission_review: "Submission reviewed",
  submission_draft_created: "Draft made from a submission",
  submission_venue_draft_created: "Venue draft made from a submission",
  submission_linked_existing_place: "Submission linked to an existing place",
  linked_submission_approved: "Linked submission approved",
  inventory_import_created: "Imported as a draft",
  inventory_import_batch: "CSV import"
};

// Bookkeeping fields that say nothing about the listing itself.
const HIDDEN_FIELDS = new Set([
  "adminEmail",
  "batchId",
  "updated_at",
  "created_at"
]);

const MAX_CHANGES = 6;
const MAX_VALUE_LENGTH = 60;

export function normalizeActivityFilter(value: unknown): ActivityFilter {
  return value === "place" || value === "event" || value === "import"
    ? value
    : "all";
}

export function describeAction(action: string): string {
  if (ACTION_LABELS[action]) {
    return ACTION_LABELS[action];
  }

  // Unknown action: "some_new_action" -> "Some new action".
  const words = action.replace(/[_-]+/g, " ").trim();
  return words ? words[0].toUpperCase() + words.slice(1) : "Change";
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

export function formatActivityValue(value: unknown): string {
  if (value === null || value === undefined || value === "") {
    return "empty";
  }

  if (typeof value === "string") {
    const text = value.replace(/\s+/g, " ").trim();
    return text.length > MAX_VALUE_LENGTH
      ? `${text.slice(0, MAX_VALUE_LENGTH - 1)}…`
      : text;
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }

  if (Array.isArray(value)) {
    return value.length === 0 ? "empty" : `${value.length} items`;
  }

  return "updated";
}

function sameValue(first: unknown, second: unknown): boolean {
  return JSON.stringify(first ?? null) === JSON.stringify(second ?? null);
}

function fieldLabel(field: string): string {
  return field
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/_/g, " ")
    .toLowerCase();
}

// "status: draft → published", one line per field that changed.
export function describeChanges(
  previousValue: unknown,
  newValue: unknown
): { lines: string[]; more: number } {
  const before = asRecord(previousValue);
  const after = asRecord(newValue);
  const lines: string[] = [];

  for (const field of Object.keys(after)) {
    if (HIDDEN_FIELDS.has(field)) continue;
    if (field in before && sameValue(before[field], after[field])) continue;

    const next = formatActivityValue(after[field]);
    lines.push(
      field in before
        ? `${fieldLabel(field)}: ${formatActivityValue(before[field])} → ${next}`
        : `${fieldLabel(field)}: ${next}`
    );
  }

  return {
    lines: lines.slice(0, MAX_CHANGES),
    more: Math.max(0, lines.length - MAX_CHANGES)
  };
}
