"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireVentureAdmin } from "@/lib/auth/admin";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { WINNIPEG_NEIGHBOURHOODS } from "@/lib/winnipeg-neighbourhoods";

// Hide = status "archived" (off the public site, kept in the database).
// Restore = status "draft" (back in Listings; publish it from the editor).
const TABLES = { place: "places", event: "events" } as const;
const NEXT_STATUS = { hide: "archived", restore: "draft" } as const;

function field(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function safeReturnTo(value: string): string {
  return value.startsWith("/admin/") && !value.startsWith("//")
    ? value
    : "/admin/listings";
}

export async function setListingVisibility(formData: FormData) {
  const admin = await requireVentureAdmin();

  const entityType = field(formData, "entityType");
  const id = field(formData, "id");
  const change = field(formData, "change");

  if (entityType !== "place" && entityType !== "event") {
    throw new Error("Unknown listing type.");
  }
  if (change !== "hide" && change !== "restore") {
    throw new Error("Unknown change.");
  }
  if (!id) {
    throw new Error("The listing ID is missing.");
  }

  const table = TABLES[entityType];
  const status = NEXT_STATUS[change];
  const supabase = getSupabaseAdminClient();

  const before = await supabase
    .from(table)
    .select("id, status")
    .eq("id", id)
    .maybeSingle();

  if (before.error || !before.data) {
    throw new Error(
      `Could not find this listing: ${before.error?.message ?? "no row"}`
    );
  }

  if (before.data.status !== status) {
    const result = await supabase
      .from(table)
      .update({ status })
      .eq("id", id);

    if (result.error) {
      throw new Error(`Could not update this listing: ${result.error.message}`);
    }

    const audit = await supabase.from("audit_log").insert({
      actor_id: admin.id,
      entity_type: entityType,
      entity_id: id,
      action: change === "hide" ? "admin_listing_hide" : "admin_listing_restore",
      previous_value: { status: before.data.status },
      new_value: { status },
      source: "admin-listings"
    });

    if (audit.error) {
      console.error("Listing hide/restore audit log failed", {
        entityType,
        id,
        message: audit.error.message
      });
    }
  }

  revalidatePath("/", "layout");
  redirect(safeReturnTo(field(formData, "returnTo")));
}

// ---- Listings hub: bulk changes -------------------------------------------

export type BulkListingChange = "publish" | "hide" | "draft" | "area";

export type BulkListingResult = {
  ok: boolean;
  updated: number;
  skipped: string[];
  message: string;
};

const BULK_LIMIT = 200;
const ID_PATTERN = /^[0-9a-f-]{8,64}$/i;
const BULK_STATUS = {
  publish: "published",
  hide: "archived",
  draft: "draft"
} as const;
const BULK_AUDIT_ACTION = {
  publish: "admin_listing_publish",
  hide: "admin_listing_hide",
  draft: "admin_listing_restore",
  area: "admin_listing_set_area"
} as const;

export async function bulkUpdateListings(input: {
  items: { entityType: string; id: string }[];
  change: BulkListingChange;
  area?: string;
}): Promise<BulkListingResult> {
  const admin = await requireVentureAdmin();
  const change = input?.change;

  if (!(change in BULK_AUDIT_ACTION)) {
    return { ok: false, updated: 0, skipped: [], message: "Unknown change." };
  }

  const items = Array.isArray(input.items) ? input.items : [];
  if (items.length === 0 || items.length > BULK_LIMIT) {
    return {
      ok: false,
      updated: 0,
      skipped: [],
      message: `Pick between 1 and ${BULK_LIMIT} listings.`
    };
  }

  const area = typeof input.area === "string" ? input.area.trim() : "";
  if (change === "area" && !WINNIPEG_NEIGHBOURHOODS.includes(area)) {
    return { ok: false, updated: 0, skipped: [], message: "Pick an area from the list." };
  }

  const supabase = getSupabaseAdminClient();
  const skipped: string[] = [];
  let updated = 0;
  const now = new Date();

  for (const item of items) {
    const entityType = item?.entityType;
    const id = typeof item?.id === "string" ? item.id : "";

    if ((entityType !== "place" && entityType !== "event") || !ID_PATTERN.test(id)) {
      skipped.push("A listing with a bad ID");
      continue;
    }

    const table = TABLES[entityType];
    const columns =
      entityType === "place"
        ? "id, name, status, neighbourhood"
        : "id, title, status, start_at, end_at";
    const before = await supabase.from(table).select(columns).eq("id", id).maybeSingle();

    if (before.error || !before.data) {
      skipped.push(`A listing that no longer exists`);
      continue;
    }

    const row = before.data as unknown as {
      name?: string;
      title?: string;
      status: string;
      neighbourhood?: string | null;
      start_at?: string;
      end_at?: string | null;
    };
    const name = row.name ?? row.title ?? "Listing";
    const update: Record<string, unknown> = {};

    if (change === "area") {
      if (entityType === "event") {
        skipped.push(`${name} (events take their area from the venue)`);
        continue;
      }
      if (row.neighbourhood === area) {
        continue;
      }
      update.neighbourhood = area;
    } else {
      const status = BULK_STATUS[change];
      if (row.status === status) {
        continue;
      }
      if (change === "publish" && entityType === "event") {
        const end = new Date(row.end_at ?? row.start_at ?? "");
        if (Number.isFinite(end.getTime()) && end < now) {
          skipped.push(`${name} (already over)`);
          continue;
        }
      }
      update.status = status;
      if (change === "publish") {
        update.published_at = now.toISOString();
      }
    }

    update.updated_at = now.toISOString();
    const result = await supabase.from(table).update(update).eq("id", id);

    if (result.error) {
      skipped.push(`${name} (${result.error.message})`);
      continue;
    }

    updated += 1;

    const audit = await supabase.from("audit_log").insert({
      actor_id: admin.id,
      entity_type: entityType,
      entity_id: id,
      action: BULK_AUDIT_ACTION[change],
      previous_value:
        change === "area"
          ? { neighbourhood: row.neighbourhood ?? null }
          : { status: row.status },
      new_value: change === "area" ? { neighbourhood: area } : { status: update.status },
      source: "admin-listings-hub"
    });

    if (audit.error) {
      console.error("Listings hub audit log failed", {
        entityType,
        id,
        message: audit.error.message
      });
    }
  }

  if (updated > 0) {
    revalidatePath("/", "layout");
  }

  const verb = {
    publish: "Published",
    hide: "Hid",
    draft: "Moved to drafts",
    area: "Set the area on"
  }[change];
  const noun = updated === 1 ? "listing" : "listings";
  const message =
    `${verb} ${updated} ${noun}.` +
    (skipped.length ? ` Skipped ${skipped.length}: ${skipped.join("; ")}.` : "");

  return { ok: skipped.length === 0, updated, skipped, message };
}
