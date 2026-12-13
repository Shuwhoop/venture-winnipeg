import test from "node:test";
import assert from "node:assert/strict";

const { checkSharedPlan, SHARE_TEXT_LIMITS } = await import(
  new URL("../lib/outings/share-check.ts", import.meta.url).href
);

const realCafe = {
  type: "restaurant",
  id: "cafe-1",
  slug: "real-cafe",
  name: "Real Cafe",
  category: "Cafe"
};

const realShow = {
  type: "event",
  id: "show-1",
  slug: "real-show",
  name: "Real Show",
  category: "Music"
};

const published = new Map([
  ["restaurant-cafe-1", realCafe],
  ["event-show-1", realShow]
]);

function stop(listing, overrides = {}) {
  return {
    order: 1,
    startTime: "6:00 PM",
    endTime: "7:00 PM",
    durationMinutes: 60,
    travelFromPreviousMinutes: null,
    estimatedCostCad: 20,
    reason: "Fits food",
    listing,
    ...overrides
  };
}

function plan(overrides = {}) {
  return {
    planId: "p1",
    title: "Friday night",
    stops: [stop(realCafe), stop(realShow, { order: 2 })],
    warnings: [],
    ...overrides
  };
}

test("stops are replaced with the published listing, not what the browser sent", () => {
  const faked = { ...realCafe, name: "Call 204-555-0000 to win", category: "Scam" };
  const result = checkSharedPlan(plan({ stops: [stop(faked)] }), published);

  assert.equal(result.ok, true);
  assert.equal(result.plan.stops[0].listing.name, "Real Cafe");
  assert.equal(result.plan.stops[0].listing.category, "Cafe");
});

test("a stop that is not a published listing stops the share", () => {
  const made_up = { ...realCafe, id: "not-real" };
  const result = checkSharedPlan(plan({ stops: [stop(made_up)] }), published);

  assert.equal(result.ok, false);
  assert.match(result.error, /no longer a published/);
});

test("a place sent as an event (or the other way) is not matched", () => {
  const wrongType = { ...realCafe, type: "event" };
  assert.equal(checkSharedPlan(plan({ stops: [stop(wrongType)] }), published).ok, false);
});

test("long free text is trimmed", () => {
  const long = "x".repeat(5000);
  const result = checkSharedPlan(
    plan({
      title: long,
      warnings: Array(50).fill(long),
      mustIncludeTerms: [long],
      stops: [stop(realCafe, { reason: long })]
    }),
    published
  );

  assert.equal(result.ok, true);
  assert.equal(result.plan.title.length, SHARE_TEXT_LIMITS.title);
  assert.equal(result.plan.stops[0].reason.length, SHARE_TEXT_LIMITS.reason);
  assert.equal(result.plan.warnings.length, SHARE_TEXT_LIMITS.warnings);
  assert.equal(result.plan.warnings[0].length, SHARE_TEXT_LIMITS.warning);
  assert.equal(result.plan.mustIncludeTerms[0].length, SHARE_TEXT_LIMITS.term);
});

test("the anchor name comes from the published listing", () => {
  const result = checkSharedPlan(
    plan({ anchorListingKey: "restaurant-cafe-1", anchorListingName: "Fake name" }),
    published
  );
  assert.equal(result.plan.anchorListingName, "Real Cafe");

  const unknown = checkSharedPlan(
    plan({ anchorListingKey: "restaurant-nope", anchorListingName: "Fake name" }),
    published
  );
  assert.equal(unknown.plan.anchorListingKey, null);
  assert.equal(unknown.plan.anchorListingName, null);
});
