"use server";

import { revalidatePath } from "next/cache";

import {
  planReview,
  type ReviewAction,
  type ReviewFacts
} from "@/lib/admin/listing-review";
import { requireVentureAdmin } from "@/lib/auth/admin";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

const TABLES = { place: "places", event: "events" } as const;
const ID_PATTERN = /^[0-9a-f-]{8,64}$/i;

export type ReviewResult = { ok: boolean; message: string };

type PlaceFactsRow = {
  status: string;
  verification_status: string;
  latitude: number | null;
  longitude: number | null;
  open_status: string | null;
};

type EventFactsRow = {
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
      ? "status, verification_status, latitude, longitude, open_status"
      : "status, verification_status, venue_id, start_at, end_at, expires_at";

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

  if (entityType === "place") {
    const row = listing.data as unknown as PlaceFactsRow;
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
    return { ok: false, message: plan.error };
  }

  const result = await supabase
    .from(table)
    .update({ ...plan.update, updated_at: now.toISOString() })
    .eq("id", id);

  if (result.error) {
    return { ok: false, message: `Could not save: ${result.error.message}` };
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
    source: "admin-review-queue"
  });

  if (audit.error) {
    console.error("Review queue audit log failed", {
      entityType,
      id,
      message: audit.error.message
    });
  }

  revalidatePath("/", "layout");
  return { ok: true, message: plan.message };
}
