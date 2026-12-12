import test from "node:test";
import assert from "node:assert/strict";

const { buildSitemapEntries, getSiteUrl, isIndexable, DISALLOWED_PATHS, STATIC_PUBLIC_PATHS } = await import(
  new URL("../lib/seo/site-map.ts", import.meta.url).href
);

test("site address: app URL first, then Vercel's production address", () => {
  assert.equal(getSiteUrl({ NEXT_PUBLIC_APP_URL: "https://venture.example/" }), "https://venture.example");
  assert.equal(getSiteUrl({ NEXT_PUBLIC_APP_URL: "venture.example", VERCEL_PROJECT_PRODUCTION_URL: "v.vercel.app" }), "https://v.vercel.app");
  assert.equal(getSiteUrl({}), "http://localhost:3000");
});

test("only the live site can be indexed", () => {
  assert.equal(isIndexable({ VERCEL_ENV: "production" }), true);
  assert.equal(isIndexable({ VERCEL_ENV: "preview" }), false);
  assert.equal(isIndexable({}), false);
});

test("sitemap lists main pages and each listing once", () => {
  const entries = buildSitemapEntries("https://v.test", [
    { slug: "the-forks", updated_at: "2026-12-01T10:00:00Z" },
    { slug: "the-forks", updated_at: null },
    { slug: "jazz-night", updated_at: "not a date" },
    { slug: "", updated_at: null },
    { slug: "bad slug/../x", updated_at: null }
  ]);
  const urls = entries.map((entry) => entry.url);
  assert.equal(urls[0], "https://v.test/");
  assert.equal(urls.length, STATIC_PUBLIC_PATHS.length + 2);
  assert.ok(urls.includes("https://v.test/listings/the-forks"));
  assert.ok(urls.includes("https://v.test/listings/jazz-night"));
  const forks = entries.find((entry) => entry.url.endsWith("/the-forks"));
  assert.equal(forks.lastModified.toISOString(), "2026-12-01T10:00:00.000Z");
  assert.equal(entries.find((entry) => entry.url.endsWith("/jazz-night")).lastModified, undefined);
});

test("private areas are never in the sitemap and are blocked for crawlers", () => {
  const urls = buildSitemapEntries("https://v.test", []).map((entry) => new URL(entry.url).pathname);
  for (const blocked of DISALLOWED_PATHS) {
    assert.ok(!urls.some((path) => path.startsWith(blocked)), blocked);
  }
  for (const privatePath of ["/admin", "/profile", "/saved", "/outings/"]) {
    assert.ok(DISALLOWED_PATHS.includes(privatePath), privatePath);
  }
});
