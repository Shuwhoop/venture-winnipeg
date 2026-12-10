import test from "node:test";
import assert from "node:assert/strict";

const helpers = await import(
  new URL(
    "../app/build-outing/results/results-helpers.ts",
    import.meta.url
  ).href
);

function makeStop(overrides = {}, listingOverrides = {}) {
  return {
    order: 1,
    startTime: "18:00",
    endTime: "19:30",
    listing: {
      id: "1",
      type: "place",
      name: "Test Spot",
      category: "Restaurant",
      subtitle: "",
      description: "",
      neighbourhood: "Exchange District",
      address: "123 Main St",
      ...listingOverrides
    },
    ...overrides
  };
}

test("plan dates are shown as a full Winnipeg calendar date", () => {
  assert.equal(
    helpers.formatPlanDate("2026-12-04"),
    "Friday, December 4, 2026"
  );
  assert.equal(
    helpers.formatPlanDate("not-a-date"),
    "not-a-date"
  );
});

test("costs say when a price is unknown instead of implying it is free", () => {
  assert.equal(helpers.formatCost(null), "Price not confirmed");
  assert.equal(helpers.formatCost(0), "Free");
  assert.match(helpers.formatCost(25), /25/);
});

test("share text lists every stop in order with times", () => {
  const plan = {
    title: "Friday night out",
    date: "2026-12-04",
    stops: [
      makeStop(),
      makeStop(
        { order: 2, startTime: "19:45", endTime: "21:00" },
        { id: "2", name: "Second Spot" }
      )
    ]
  };

  assert.equal(
    helpers.buildShareText(plan),
    [
      "Friday night out",
      "Friday, December 4, 2026",
      "",
      "1. 18:00–19:30: Test Spot",
      "2. 19:45–21:00: Second Spot",
      "",
      "Built with Venture Winnipeg"
    ].join("\n")
  );
});

test("directions link is URL-encoded and anchored to Winnipeg", () => {
  const url = helpers.getDirectionsUrl(makeStop().listing);

  assert.ok(url.startsWith("https://www.google.com/maps/dir/?api=1&destination="));
  assert.ok(url.endsWith(encodeURIComponent("Test Spot, 123 Main St, Exchange District, Winnipeg")));
});

test("stop kind uses the saved kind, then the listing type, then keywords", () => {
  assert.equal(helpers.getStopKind(makeStop({ kind: "event" })), "event");
  assert.equal(helpers.getStopKind(makeStop({}, { type: "event" })), "event");
  assert.equal(helpers.getStopKind(makeStop({}, { placeType: "brewery" })), "drinks");
  assert.equal(helpers.getStopKind(makeStop({}, { category: "Cocktail bar" })), "drinks");
  assert.equal(helpers.getStopKind(makeStop()), "food");
});

test("stop mix summaries and recipe chips match the requested counts", () => {
  const mix = { food: 2, events: 1, drinks: 1 };

  assert.equal(helpers.formatMixSummary(mix), "2 food • 1 event • 1 drinks");
  assert.equal(helpers.formatMixSummary(undefined), "Flexible route");
  assert.equal(helpers.countRequestedStops(mix), 4);
  assert.equal(helpers.countRequestedStops(undefined), 0);
  assert.equal(helpers.getRecipeItems(mix).length, 4);
  assert.deepEqual(
    helpers.getRecipeItems({ food: 0, events: 0, drinks: 0 }).map((item) => item.key),
    ["flexible"]
  );
});

test("stop clock reads both 24-hour and AM/PM times", () => {
  assert.equal(helpers.formatStopClock("18:05"), "6:05 pm");
  assert.equal(helpers.formatStopClock("6:05 PM"), "6:05 pm");
  assert.equal(helpers.formatStopClock("12:30 AM"), "12:30 am");
  assert.equal(helpers.formatStopClock("12:15 PM"), "12:15 pm");
  assert.equal(helpers.formatStopClock("9:40 am"), "9:40 am");
  assert.equal(helpers.formatStopClock("soon"), "soon");
});
