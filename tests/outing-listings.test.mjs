import test from "node:test";
import assert from "node:assert/strict";

const { loadOutingListings, OUTING_LISTINGS_UNAVAILABLE } = await import(
  new URL("../lib/outings/outing-listings.ts", import.meta.url).href
);

const event = { id: "e1", type: "event" };
const place = { id: "p1", type: "place" };

test("returns both lists when both load", async () => {
  const result = await loadOutingListings(
    async () => [event],
    async () => [place]
  );
  assert.deepEqual(result, { events: [event], places: [place] });
});

test("empty lists still count as loaded", async () => {
  const result = await loadOutingListings(async () => [], async () => []);
  assert.deepEqual(result, { events: [], places: [] });
});

test("a failed events read is not treated as no events", async () => {
  const result = await loadOutingListings(async () => null, async () => [place]);
  assert.equal(result, null);
});

test("a failed places read is not treated as no places", async () => {
  const result = await loadOutingListings(async () => [event], async () => null);
  assert.equal(result, null);
});

test("the message asks the person to try again", () => {
  assert.match(OUTING_LISTINGS_UNAVAILABLE, /try again/i);
});
