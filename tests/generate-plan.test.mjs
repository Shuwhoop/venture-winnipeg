import test from "node:test";
import assert from "node:assert/strict";

const { generateOutingPlan, RECOMMENDATION_VERSION } = await import(
  new URL("../lib/outings/generate-plan.ts", import.meta.url).href
);
const { parseOutingDraft } = await import(
  new URL("../lib/outings/outing-draft.ts", import.meta.url).href
);

// 2026-12-04 is a Friday. Built the same way the route builds it.
function draft(overrides = {}) {
  const parsed = parseOutingDraft({
    planningMode: "group",
    buildMethod: "surprise",
    outingTypeId: "night-out",
    outingTypeTitle: "Night out",
    date: "2026-12-04",
    startTime: "18:00",
    duration: "3 hours",
    interests: [],
    neighbourhoods: [],
    budget: "flexible",
    transportation: "walk",
    alcoholFree: false,
    partySize: 2,
    maxTravelMinutes: 30,
    totalStops: 2,
    ...overrides
  });
  assert.ok(parsed, "test draft should be valid");
  return parsed;
}

function place(id, overrides = {}) {
  return {
    type: "restaurant",
    id,
    name: `Place ${id}`,
    category: "Restaurant",
    subtitle: "",
    description: "Neighbourhood dining room",
    neighbourhood: "Exchange District",
    placeType: "restaurant",
    price: "$$",
    priceLevel: 2,
    verification: "verified_venture",
    latitude: 49.8990,
    longitude: -97.1380,
    weeklyHours: { friday: { open: "11:00", close: "23:00" } },
    ...overrides
  };
}

const listings = [
  place("1"),
  place("2", { latitude: 49.8995, longitude: -97.1385 }),
  place("3", { latitude: 49.9000, longitude: -97.1390 })
];

test("builds a plan with the draft's answers and the summary counts", () => {
  const result = generateOutingPlan(draft(), listings);
  assert.equal(result.ok, true);
  const { plan, summary } = result;

  assert.equal(plan.recommendationVersion, RECOMMENDATION_VERSION);
  assert.equal(plan.date, "2026-12-04");
  assert.equal(plan.requestedStartTime, "18:00");
  assert.equal(plan.partySize, 2);
  assert.equal(plan.candidateCount, 3);
  assert.ok(plan.stops.length >= 1);
  assert.equal(plan.actualStopCount, plan.stops.length);
  assert.equal(plan.planStatus, summary.planStatus);
  assert.match(plan.planId, /^[0-9a-f-]{36}$/);
  assert.ok(!Number.isNaN(Date.parse(plan.generatedAt)));
});

test("group total is the per-person estimate times party size", () => {
  const { plan } = generateOutingPlan(draft({ partySize: 4 }), listings);
  assert.equal(plan.stops.length, 2);
  assert.equal(plan.estimatedTotalCad, 60);
  assert.equal(plan.estimatedGroupTotalCad, 240);
});

test("closed places are not candidates, so there are no stops", () => {
  const closed = listings.map((listing) => ({
    ...listing,
    weeklyHours: { friday: { closed: true } }
  }));
  const result = generateOutingPlan(draft(), closed);
  assert.equal(result.ok, true);
  assert.equal(result.plan.candidateCount, 0);
  assert.equal(result.plan.stops.length, 0);
  assert.equal(result.plan.planStatus, "empty");
});

test("an anchor that isn't available in the window is refused with 409", () => {
  const result = generateOutingPlan(
    draft({ buildMethod: "anchor", anchorListingKey: "restaurant-missing" }),
    listings
  );
  assert.deepEqual(
    { ok: result.ok, status: result.status },
    { ok: false, status: 409 }
  );
  assert.match(result.error, /starting point is not available/);
});

test("an available anchor ends up in the plan", () => {
  const result = generateOutingPlan(
    draft({ buildMethod: "anchor", anchorListingKey: "restaurant-2" }),
    listings
  );
  assert.equal(result.ok, true);
  assert.ok(
    result.plan.stops.some((stop) => stop.listing.id === "2"),
    "anchor stop should be in the plan"
  );
});

test("a bad start time is refused with 400, never thrown", () => {
  const result = generateOutingPlan(
    { ...draft(), startTime: "25:99" },
    listings
  );
  assert.deepEqual(
    { ok: result.ok, status: result.status },
    { ok: false, status: 400 }
  );
});
