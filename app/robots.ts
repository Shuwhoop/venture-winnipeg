import type { MetadataRoute } from "next";

import { DISALLOWED_PATHS, getSiteUrl, isIndexable } from "@/lib/seo/site-map";

// Built per request so preview deployments never invite indexing.
export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  if (!isIndexable(process.env)) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }

  const siteUrl = getSiteUrl(process.env);

  return {
    rules: { userAgent: "*", allow: "/", disallow: DISALLOWED_PATHS },
    sitemap: `${siteUrl}/sitemap.xml`
  };
}
