// Pure helpers for /sitemap.xml and /robots.txt. No imports, so tests can
// load this file directly with Node.

export type SitemapRow = { slug: string; updated_at: string | null };

export type SitemapEntry = {
  url: string;
  lastModified?: Date;
  changeFrequency?: "daily" | "weekly" | "monthly";
  priority?: number;
};

// Public pages worth finding in search. Personal or private areas (profile,
// saved, admin, outing share links, outing results) are not listed.
export const STATIC_PUBLIC_PATHS: { path: string; changeFrequency: SitemapEntry["changeFrequency"]; priority: number }[] = [
  { path: "/", changeFrequency: "daily", priority: 1 },
  { path: "/explore", changeFrequency: "daily", priority: 0.9 },
  { path: "/tonight", changeFrequency: "daily", priority: 0.8 },
  { path: "/build-outing", changeFrequency: "weekly", priority: 0.7 },
  { path: "/newsletter", changeFrequency: "weekly", priority: 0.5 },
  { path: "/submit", changeFrequency: "monthly", priority: 0.4 },
  { path: "/support", changeFrequency: "monthly", priority: 0.3 },
  { path: "/privacy", changeFrequency: "monthly", priority: 0.2 },
  { path: "/terms", changeFrequency: "monthly", priority: 0.2 },
  { path: "/accessibility", changeFrequency: "monthly", priority: 0.2 }
];

// Areas search engines should skip: private to a person, admin, or not a page.
export const DISALLOWED_PATHS = [
  "/admin",
  "/api/",
  "/auth/",
  "/sign-in",
  "/profile",
  "/saved",
  "/outings/",
  "/build-outing/results",
  "/newsletter/confirm",
  "/newsletter/unsubscribe",
  "/offline"
];

// The site's public address, without a trailing slash. Prefers the app URL
// Prince set, then the production address Vercel provides.
export function getSiteUrl(env: Record<string, string | undefined>): string {
  const configured = (env.NEXT_PUBLIC_APP_URL || "").trim().replace(/\/+$/, "");
  if (/^https?:\/\//.test(configured)) return configured;

  const vercel = (env.VERCEL_PROJECT_PRODUCTION_URL || "").trim().replace(/\/+$/, "");
  if (vercel) return `https://${vercel}`;

  return "http://localhost:3000";
}

// Only the live site may be indexed; previews and local dev say "keep out"
// so search engines don't list copies of Venture.
export function isIndexable(env: Record<string, string | undefined>): boolean {
  return env.VERCEL_ENV === "production";
}

function readDate(value: string | null): Date | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

const SAFE_SLUG = /^[a-z0-9][a-z0-9-]{0,199}$/i;

export function buildSitemapEntries(siteUrl: string, rows: SitemapRow[]): SitemapEntry[] {
  const entries: SitemapEntry[] = STATIC_PUBLIC_PATHS.map(({ path, changeFrequency, priority }) => ({
    url: `${siteUrl}${path}`,
    changeFrequency,
    priority
  }));

  const seen = new Set<string>();
  for (const row of rows) {
    if (!row.slug || !SAFE_SLUG.test(row.slug) || seen.has(row.slug)) continue;
    seen.add(row.slug);
    entries.push({
      url: `${siteUrl}/listings/${row.slug}`,
      lastModified: readDate(row.updated_at),
      changeFrequency: "weekly",
      priority: 0.6
    });
  }

  return entries;
}
