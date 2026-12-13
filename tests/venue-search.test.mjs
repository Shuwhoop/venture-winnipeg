import test from "node:test";
import assert from "node:assert/strict";

const venues = await import(
  new URL("../lib/admin/venue-search.ts", import.meta.url).href
);

const list = [
  { slug: "burton-cummings-theatre", name: "Burton Cummings Theatre for the Performing Arts", neighbourhood: "Downtown", address: "364 Smith St", status: "published" },
  { slug: "the-park-theatre", name: "The Park Theatre", neighbourhood: "Osborne Village", address: "698 Osborne St", status: "published" },
  { slug: "cafe-postal", name: "Café Postal", neighbourhood: "St. Boniface", address: "202 Provencher Blvd", status: "draft" },
  { slug: "park-cafe", name: "Park Café", neighbourhood: "Corydon", address: "1 Main St", status: "archived" },
  { slug: "the-forks", name: "The Forks", neighbourhood: "The Forks", address: "1 Forks Market Rd", status: "published" }
];

const slugs = (items) => items.map((item) => item.slug);

test("normalizing drops accents, punctuation, case and a leading 'the'", () => {
  assert.equal(venues.normalizeVenueText("  The Café   Postal! "), "cafe postal");
  assert.equal(venues.normalizeVenueText("Shea's Burgers & Beer"), "sheas burgers and beer");
  assert.equal(venues.normalizeVenueText(""), "");
});

test("finds venues from part of the name, without 'the' or accents", () => {
  assert.deepEqual(slugs(venues.searchVenues(list, "burton")), ["burton-cummings-theatre"]);
  assert.deepEqual(slugs(venues.searchVenues(list, "cafe post")), ["cafe-postal"]);
  assert.deepEqual(slugs(venues.searchVenues(list, "the forks")), ["the-forks"]);
  assert.deepEqual(slugs(venues.searchVenues(list, "cummings theatre")), ["burton-cummings-theatre"]);
});

test("every word must match; the address and area count too", () => {
  assert.deepEqual(slugs(venues.searchVenues(list, "theatre osborne")), ["the-park-theatre"]);
  assert.deepEqual(slugs(venues.searchVenues(list, "provencher")), ["cafe-postal"]);
  assert.deepEqual(venues.searchVenues(list, "burton zzz"), []);
  assert.deepEqual(venues.searchVenues(list, "   "), []);
});

test("names starting with the words come first, then the rest", () => {
  assert.deepEqual(slugs(venues.searchVenues(list, "park")), ["the-park-theatre", "park-cafe"]);
  assert.deepEqual(slugs(venues.searchVenues(list, "park c")), ["park-cafe"]);
  assert.equal(venues.searchVenues(list, "a", 2).length, 2);
});

test("recent venues keep the newest first, without repeats", () => {
  assert.deepEqual(venues.rememberRecentVenue(["a", "b", "c"], "b"), ["b", "a", "c"]);
  assert.deepEqual(venues.rememberRecentVenue(["a", "b", "c"], "d", 3), ["d", "a", "b"]);
});

test("a single new venue after reloading is picked; none or several are not", () => {
  const added = { slug: "new-hall", name: "New Hall", neighbourhood: null, address: null, status: "draft" };
  assert.equal(venues.findNewVenue(list, [...list, added]), added);
  assert.equal(venues.findNewVenue(list, list), null);
  assert.equal(venues.findNewVenue(list, [...list, added, { ...added, slug: "other" }]), null);
});
