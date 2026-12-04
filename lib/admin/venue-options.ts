import "server-only";

import {
  getSupabaseAdminClient
} from "@/lib/supabase/admin";

/**
 * Place names for the event form's venue autocomplete. The importer matches
 * venues by exact (normalized) name, so suggesting real names avoids misses.
 */
export async function getVenueNameOptions(): Promise<string[]> {
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase
    .from("places")
    .select("name")
    .order("name", { ascending: true })
    .limit(5000);

  if (error) {
    console.error("Venue options could not be loaded", error);
    return [];
  }

  return Array.from(
    new Set(
      (data ?? [])
        .map((place) => String(place.name ?? "").trim())
        .filter(Boolean)
    )
  );
}
