"use server";

import { revalidatePath } from "next/cache";

import {
  planReview,
  type ReviewAction,
  type ReviewFacts
} from "@/lib/admin/listing-review";
import { requireVentureAdmin, type VentureAdmin } from "@/lib/auth/admin";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

const TABLES = { place: "places", event: "events" } as const;
const ID_PATTERN = /^[0-9a-f-]{8,64}$/i;

export type ReviewResult = { ok: boolean; message: string };

type PlaceFactsRow = {
  name: string;
  status: string;
  verification_status: string;
  latitude: number | null;
  longitude: number | null;
  open_status: string | null;
};

type EventFactsRow = {
  title: string;
  status: string;
  verification_status: string;
  venue_id: string | null;
  start_at: string;
  end_at: string | null;
  expires_at: string | null;
};

// Loads the listing fresh, checks the rules, saves, and records who did it.
export async function reviewListing(input: {
  entityType: string;
  id: string;
  action: string;
}): Promise<ReviewResult> {
  const admin = await requireVentureAdmin();
  const result = await reviewOne(admin, input, "admin-review-queue");

  if (result.ok) {
    revalidatePath("/", "layout");
  }

  return { ok: result.ok, message: result.message };
}

const BULK_VERIFY_LIMIT = 200;

export type BulkVerifyResult = {
  ok: boolean;
  updated: number;
  skipped: string[];
  message: string;
};

// Listings hub: mark many listings verified, with the same rules as the
// single Verify button (each needs an official source link).
export async function bulkVerifyListings(input: {
  items: { entityType: string; id: string }[];
}): Promise<BulkVerifyResult> {
  const admin = await requireVentureAdmin();
  const items = Array.isArray(input?.items) ? input.items : [];

  if (items.length === 0 || items.length > BULK_VERIFY_LIMIT) {
    return {
      ok: false,
      updated: 0,
      skipped: [],
      message: `Pick between 1 and ${BULK_VERIFY_LIMIT} listings.`
    };
  }

  let updated = 0;
  const skipped: string[] = [];

  for (const item of items) {
    const result = await reviewOne(
      admin,
      { entityType: item?.entityType, id: item?.id, action: "verify" },
      "admin-listings-hub"
    );

    if (result.ok) {
      updated += 1;
    } else {
      skipped.push(`${result.name ?? "A listing"} (${result.message})`);
    }
  }

  if (updated > 0) {
    revalidatePath("/", "layout");
  }

  const noun = updated === 1 ? "listing" : "listings";
  return {
    ok: skipped.length === 0,
    updated,
    skipped,
    message:
      `Verified ${updated} ${noun}.` +
      (skipped.length ? ` Skipped ${skipped.length}: ${skipped.join("; ")}.` : "")
  };
}

async function reviewOne(
  admin: VentureAdmin,
  input: { entityType: unknown; id: unknown; action: unknown },
  source: string
): Promise<ReviewResult & { name?: string }> {
  const entityType = input?.entityType;
  const id = typeof input?.id === "string" ? input.id : "";
  const action = input?.action;

  if ((entityType !== "place" && entityType !== "event") || !ID_PATTERN.test(id)) {
    return { ok: false, message: "This listing could not be found." };
  }
  if (action !== "verify" && action !== "verify-publish") {
    return { ok: false, message: "Unknown action." };
  }

  const supabase = getSupabaseAdminClient();
  const table = TABLES[entityType];
  const columns =
    entityType === "place"
      ? "name, status, verification_status, latitude, longitude, open_status"
      : "title, status, verification_status, venue_id, start_at, end_at, expires_at";

  const [listing, sources] = await Promise.all([
    supabase.from(table).select(columns).eq("id", id).maybeSingle(),
    supabase
      .from("listing_sources")
      .select("source_url")
      .eq("entity_type", entityType)
      .eq("entity_id", id)
  ]);

  if (listing.error || !listing.data) {
    return { ok: false, message: "This listing no longer exists." };
  }

  const now = new Date();
  const hasSource = (sources.data ?? []).some(
    (row: { source_url: string | null }) => Boolean(row.source_url?.trim())
  );
  let facts: ReviewFacts;
  let name: string;

  if (entityType === "place") {
    const row = listing.data as unknown as PlaceFactsRow;
    name = row.name;
    facts = {
      entityType,
      status: row.status,
      verificationStatus: row.verification_status,
      hasSource,
      hasLocation:
        Number.isFinite(row.latitude) && Number.isFinite(row.longitude),
      closed:
        row.open_status === "temporarily_closed" ||
        row.open_status === "permanently_closed",
      ended: false
    };
  } else {
    const row = listing.data as unknown as EventFactsRow;
    name = row.title;
    const end = new Date(row.end_at ?? row.start_at);
    const expires = row.expires_at ? new Date(row.expires_at) : null;
    facts = {
      entityType,
      status: row.status,
      verificationStatus: row.verification_status,
      hasSource,
      hasLocation: Boolean(row.venue_id),
      closed: false,
      ended: end < now || (expires !== null && expires < now)
    };
  }

  const plan = planReview(facts, action as ReviewAction, now);

  if (!plan.ok) {
    return { ok: false, message: plan.error, name };
  }

  const result = await supabase
    .from(table)
    .update({ ...plan.update, updated_at: now.toISOString() })
    .eq("id", id);

  if (result.error) {
    return { ok: false, message: `Could not save: ${result.error.message}`, name };
  }

  const audit = await supabase.from("audit_log").insert({
    actor_id: admin.id,
    entity_type: entityType,
    entity_id: id,
    action:
      action === "verify" ? "admin_listing_verify" : "admin_listing_verify_publish",
    previous_value: {
      status: facts.status,
      verification_status: facts.verificationStatus
    },
    new_value: plan.update,
    source
  });

  if (audit.error) {
    console.error("Review queue audit log failed", {
      entityType,
      id,
      message: audit.error.message
    });
  }

  return { ok: true, message: plan.message, name };
}
