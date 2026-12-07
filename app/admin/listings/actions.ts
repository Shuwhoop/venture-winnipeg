"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireVentureAdmin } from "@/lib/auth/admin";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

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
    : "/admin/data-health";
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
