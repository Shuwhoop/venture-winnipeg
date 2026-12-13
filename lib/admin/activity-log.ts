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
  admin_listing_undo: "Undone",
  admin_listing_expire: "Marked finished",
  admin_listing_hours_load: "Opening hours added",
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
  "undoneEntryId",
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

  return Object.keys(value as object).length === 0 ? "empty" : "updated";
}

// JSON with object keys sorted: the database's jsonb stores keys in its
// own order, so a plain JSON.stringify comparison could differ.
function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(canonicalJson).join(",")}]`;
  }

  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonicalJson(record[key])}`)
      .join(",")}}`;
  }

  return JSON.stringify(value ?? null);
}

function sameValue(first: unknown, second: unknown): boolean {
  return canonicalJson(first) === canonicalJson(second);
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

// ---- Undo -----------------------------------------------------------------

// Only simple field changes can be undone. Edits from the full editor touch
// many fields and stay a job for the editor.
const UNDOABLE_ACTIONS = new Set([
  "admin_listing_hide",
  "admin_listing_restore",
  "admin_listing_publish",
  "admin_listing_set_area",
  "admin_listing_verify",
  "admin_listing_verify_publish",
  "admin_listing_expire",
  "admin_listing_hours_load",
  "admin_listing_undo"
]);

// Fields undo may put back. All are plain text except weekly_hours.
const UNDOABLE_FIELDS = [
  "status",
  "verification_status",
  "neighbourhood",
  "weekly_hours"
] as const;

export type UndoListingNow = {
  status: string | null;
  verification_status: string | null;
  neighbourhood?: string | null;
  // Places only.
  weekly_hours?: unknown;
  // Events only: true once the event has finished.
  eventOver?: boolean;
};

export type UndoPlan =
  | { ok: true; update: Record<string, unknown>; before: Record<string, unknown> }
  | { ok: false; reason: string };

// What undoing one log entry would change, or why it can't. Undo only runs
// while the listing still looks exactly as that change left it, so a later
// change is never silently overwritten.
export function planUndo(
  entry: { action: string; entityType: string; previousValue: unknown; newValue: unknown },
  now: UndoListingNow | null
): UndoPlan {
  if (!UNDOABLE_ACTIONS.has(entry.action)) {
    return { ok: false, reason: "This kind of change can't be undone here." };
  }

  if (entry.entityType !== "place" && entry.entityType !== "event") {
    return { ok: false, reason: "Only place and event changes can be undone." };
  }

  if (!now) {
    return { ok: false, reason: "This listing is no longer in Venture." };
  }

  const before = asRecord(entry.previousValue);
  const after = asRecord(entry.newValue);
  const current = now as Record<string, unknown>;
  const update: Record<string, unknown> = {};
  const currentValues: Record<string, unknown> = {};

  for (const field of UNDOABLE_FIELDS) {
    if (!(field in after) || !(field in before)) continue;

    const previous = before[field];
    const plainObject =
      previous !== null && typeof previous === "object" && !Array.isArray(previous);
    if (field === "weekly_hours" ? !plainObject : previous !== null && typeof previous !== "string") {
      continue;
    }
    if (sameValue(previous, after[field])) continue;

    if (!sameValue(current[field], after[field])) {
      return {
        ok: false,
        reason: "The listing has changed since, so this can't be undone."
      };
    }

    update[field] = previous;
    currentValues[field] = current[field] ?? null;
  }

  if (Object.keys(update).length === 0) {
    return { ok: false, reason: "There is nothing to put back." };
  }

  if (update.status === null) {
    return { ok: false, reason: "The earlier status is unknown." };
  }

  if (update.status === "published" && now.eventOver) {
    return { ok: false, reason: "This event is over, so it can't be published again." };
  }

  return { ok: true, update, before: currentValues };
}
