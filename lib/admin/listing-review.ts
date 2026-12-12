/*
 * Rules for the Review & publish queue (/admin/data-health/review): which
 * listings need a human check, and what "Mark verified" and "Verify &
 * publish" change. Pure, so the rules are tested in
 * tests/listing-review.test.mjs; the server action loads fresh facts from
 * the database and applies the plan.
 */
import type {
  DataHealthRecord
} from "./data-health";

export type ReviewAction = "verify" | "verify-publish";

// What the server knows about a listing right before changing it.
export type ReviewFacts = {
  entityType: "place" | "event";
  status: string;
  verificationStatus: string;
  hasSource: boolean;
  // Places: has latitude/longitude. Events: has a venue.
  hasLocation: boolean;
  // Places: temporarily or permanently closed.
  closed: boolean;
  // Events: already over.
  ended: boolean;
};

export type ReviewPlan =
  | {
      ok: true;
      update: Record<string, string>;
      message: string;
    }
  | { ok: false; error: string };

const TRUSTED = new Set([
  "official_source",
  "verified_venture",
  "verified_business"
]);

// Listings worth a look: not hidden, not over, and either not yet trusted
// or not yet published. Live-but-unverified come first, then drafts.
export function buildReviewQueue(
  records: DataHealthRecord[]
): DataHealthRecord[] {
  const has = (record: DataHealthRecord, code: string) =>
    record.issues.some((current) => current.code === code);

  return records
    .filter(
      (record) =>
        record.status !== "archived" &&
        !has(record, "past-event") &&
        !has(record, "expired-event") &&
        !has(record, "closed-place") &&
        (!TRUSTED.has(record.verificationStatus) ||
          record.status !== "published")
    )
    .sort((first, second) => {
      const group = (record: DataHealthRecord) =>
        record.status === "published" ? 0 : record.status === "draft" ? 1 : 2;
      return (
        group(first) - group(second) ||
        first.name.localeCompare(second.name)
      );
    });
}

export function planReview(
  facts: ReviewFacts,
  action: ReviewAction,
  now: Date
): ReviewPlan {
  if (facts.status === "archived") {
    return { ok: false, error: "This listing is hidden. Restore it in Listings first." };
  }

  if (!facts.hasSource) {
    return {
      ok: false,
      error: "Add the official source link first (Edit), so there is something to check."
    };
  }

  const update: Record<string, string> = {
    verification_status: TRUSTED.has(facts.verificationStatus)
      ? facts.verificationStatus
      : "verified_venture",
    source_checked_at: now.toISOString()
  };

  if (action === "verify") {
    return { ok: true, update, message: "Marked verified." };
  }

  if (facts.closed) {
    return { ok: false, error: "This place is marked closed, so it can't be published." };
  }

  if (facts.ended) {
    return { ok: false, error: "This event is already over, so it can't be published." };
  }

  if (!facts.hasLocation) {
    return {
      ok: false,
      error:
        facts.entityType === "event"
          ? "Pick a venue first (Edit), so the event shows on the map."
          : "Add the map location first (Edit), so the place shows on the map."
    };
  }

  if (facts.status !== "published") {
    update.status = "published";
    update.published_at = now.toISOString();
  }

  return { ok: true, update, message: "Verified and published." };
}
