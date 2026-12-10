import test from "node:test";
import assert from "node:assert/strict";

const form = await import(
  new URL("../lib/admin/featured-outing-form.ts", import.meta.url).href
);

const placeId = "11111111-1111-4111-8111-111111111111";
const eventId = "22222222-2222-4222-8222-222222222222";

function input(overrides = {}) {
  return {
    title: "  Exchange   date night ",
    description: "",
    sponsorName: "",
    startsOn: "2026-12-11",
    endsOn: "2026-12-17",
    status: "draft",
    stops: [
      { type: "place", id: placeId, note: " Ask for the patio " },
      { type: "event", id: eventId, note: "" }
    ],
    ...overrides
  };
}

test("a good form is tidied up: spaces trimmed, empty fields become null", () => {
  const result = form.parseFeaturedOutingInput(input());
  assert.equal(result.ok, true);
  assert.equal(result.value.title, "Exchange date night");
  assert.equal(result.value.description, null);
  assert.equal(result.value.sponsorName, null);
  assert.deepEqual(result.value.stops, [
    { type: "place", id: placeId, note: "Ask for the patio" },
    { type: "event", id: eventId, note: null }
  ]);
});

test("dates must be real, in order, and at most 31 days long", () => {
  for (const [startsOn, endsOn] of [
    ["2026-02-30", "2026-03-02"],
    ["2026-12-17", "2026-12-11"],
    ["2026-12-01", "2027-01-05"],
    ["", "2026-12-11"]
  ]) {
    assert.equal(form.parseFeaturedOutingInput(input({ startsOn, endsOn })).ok, false, `${startsOn}..${endsOn}`);
  }
  assert.equal(form.parseFeaturedOutingInput(input({ startsOn: "2026-12-01", endsOn: "2026-12-31" })).ok, true);
});

test("stops must be real listing ids, not repeated, and at most 6", () => {
  assert.equal(form.parseFeaturedOutingInput(input({ stops: [{ type: "place", id: "nope" }] })).ok, false);
  assert.equal(form.parseFeaturedOutingInput(input({ stops: [{ type: "bar", id: placeId }] })).ok, false);
  assert.equal(
    form.parseFeaturedOutingInput(input({ stops: [{ type: "place", id: placeId }, { type: "place", id: placeId }] })).ok,
    false
  );
  const seven = Array.from({ length: 7 }, (_, index) => ({
    type: "place",
    id: `11111111-1111-4111-8111-11111111111${index}`
  }));
  assert.equal(form.parseFeaturedOutingInput(input({ stops: seven })).ok, false);
});

test("a published outing needs at least 2 stops; a draft can be empty", () => {
  assert.equal(form.parseFeaturedOutingInput(input({ status: "draft", stops: [] })).ok, true);
  assert.equal(
    form.parseFeaturedOutingInput(input({ status: "published", stops: [{ type: "place", id: placeId }] })).ok,
    false
  );
  assert.equal(form.parseFeaturedOutingInput(input({ status: "published" })).ok, true);
});

test("title and status are required and checked", () => {
  assert.equal(form.parseFeaturedOutingInput(input({ title: " a " })).ok, false);
  assert.equal(form.parseFeaturedOutingInput(input({ status: "live" })).ok, false);
  assert.equal(form.parseFeaturedOutingInput(null).ok, false);
});
