"use server";

import { requireVentureAdmin } from "@/lib/auth/admin";
import { getVenueOptions } from "@/lib/admin/venue-options";
import type { VenueOption } from "@/lib/admin/venue-search";

// Reloads the venue list, e.g. after a place was added in another tab.
export async function reloadVenueOptions(): Promise<VenueOption[]> {
  await requireVentureAdmin();
  return getVenueOptions();
}
