import "server-only";

import {
  getSupabaseAdminClient
} from "@/lib/supabase/admin";
import { fetchAllPages } from "@/lib/supabase/fetch-all-pages";
import type { VenueOption } from "@/lib/admin/venue-search";

/**
 * Places for the event form's venue picker. The form sends the chosen
 * place's slug, which is unique, so the importer can't match the wrong one.
 */
export async function getVenueOptions(): Promise<VenueOption[]> {
  const supabase = getSupabaseAdminClient();
  const { data, error } = await fetchAllPages((from, to) =>
    supabase
      .from("places")
      .select("slug,name,neighbourhood,address_line1,status")
      .order("name", { ascending: true })
      .order("id", { ascending: true })
      .range(from, to)
  );

  if (error) {
    console.error("Venue options could not be loaded", error);
    return [];
  }

  return (data ?? [])
    .map((place) => ({
      slug: String(place.slug ?? "").trim(),
      name: String(place.name ?? "").trim(),
      neighbourhood: place.neighbourhood ? String(place.neighbourhood) : null,
      address: place.address_line1 ? String(place.address_line1) : null,
      status: String(place.status ?? "draft")
    }))
    .filter((place) => place.slug && place.name);
}
