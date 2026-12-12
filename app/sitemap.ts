import type { MetadataRoute } from "next";

import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { buildSitemapEntries, getSiteUrl, type SitemapRow } from "@/lib/seo/site-map";

// Built per request so new listings show up without a redeploy.
export const dynamic = "force-dynamic";

const PAGE_SIZE = 1000;
const MAX_PAGES = 20;

// Published places, and published events that have not expired. Same rules
// as the public listing page, so the sitemap never points at a 404.
async function readPublishedSlugs(table: "places" | "events"): Promise<SitemapRow[]> {
  const supabase = getSupabaseAdminClient();
  const rows: SitemapRow[] = [];

  for (let page = 0; page < MAX_PAGES; page += 1) {
    let query = supabase
      .from(table)
      .select("slug, updated_at")
      .eq("status", "published")
      .order("slug")
      .range(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1);

    if (table === "events") {
      query = query.gt("expires_at", new Date().toISOString());
    }

    const { data, error } = await query;
    if (error) throw new Error(`${table}: ${error.message}`);

    rows.push(...((data ?? []) as SitemapRow[]));
    if (!data || data.length < PAGE_SIZE) break;
  }

  return rows;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl(process.env);

  try {
    const [places, events] = await Promise.all([
      readPublishedSlugs("places"),
      readPublishedSlugs("events")
    ]);
    return buildSitemapEntries(siteUrl, [...places, ...events]);
  } catch (error) {
    // Database down: still serve the main pages rather than an error.
    console.error(
      "Sitemap listings unavailable:",
      error instanceof Error ? error.message : String(error)
    );
    return buildSitemapEntries(siteUrl, []);
  }
}
