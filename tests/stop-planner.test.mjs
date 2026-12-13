import test from "node:test";
import assert from "node:assert/strict";

const planner = await import(
  new URL("../lib/outings/stop-planner.ts", import.meta.url).href
);

// Times are minutes from midnight. Listings have no map position, so every
// hop between stops counts as 20 minutes of travel.
const windowStart = 18 * 60;
const windowEnd = 23 * 60;

function draft(overrides = {}) {
  return {
    planningMode: "group",
    buildMethod: "mix",
    transportation: "transit",
    maxTravelMinutes: 30,
    soloPace: null,
    ...overrides
  };
}

function candidate(id, kind, overrides = {}) {
  return {
    listing: { type: kind === "event" ? "event" : "restaurant", id, name: id },
    kind,
    score: 50,
    intervals: [{ start: windowStart, end: windowEnd }],
    estimatedCostCad: 20,
    matchedInterests: [],
    ...overrides
  };
}

function summary(stops) {
  return stops.map((stop) => [
    stop.candidate.listing.id,
    stop.start,
    stop.end,
    stop.travelFromPreviousMinutes
  ]);
}

test("stops follow each other in order, with travel time between them", () => {
  const stops = planner.buildPlanForSlots(
    [{ kind: "food" }, { kind: "drinks" }],
    [candidate("dinner", "food"), candidate("bar", "drinks")],
    draft(),
    windowStart,
    windowEnd,
    null
  );

  assert.deepEqual(summary(stops), [
    ["dinner", 1080, 1140, null],
    ["bar", 1160, 1220, 20]
  ]);
});

test("a fixed-time event stays put and other stops fit before and after it", () => {
  const show = candidate("show", "event", {
    fixedStart: 20 * 60,
    intervals: [{ start: 20 * 60, end: 21 * 60 + 30 }]
  });

  const stops = planner.buildPlanForSlots(
    [{ kind: "food" }, { kind: "event" }, { kind: "drinks" }],
    [candidate("dinner", "food"), show, candidate("bar", "drinks")],
    draft(),
    windowStart,
    windowEnd,
    null
  );

  assert.deepEqual(summary(stops), [
    ["dinner", 1120, 1180, null],
    ["show", 1200, 1290, 20],
    ["bar", 1310, 1370, 20]
  ]);
});

test("the higher-scoring listing wins, and no listing is used twice", () => {
  const stops = planner.buildPlanForSlots(
    [{ kind: "food" }, { kind: "food" }],
    [
      candidate("ok", "food", { score: 40 }),
      candidate("best", "food", { score: 90 })
    ],
    draft(),
    windowStart,
    windowEnd,
    null
  );

  assert.deepEqual(
    stops.map((stop) => stop.candidate.listing.id),
    ["best", "ok"]
  );
});

test("a slot tied to one listing only takes that listing", () => {
  const stops = planner.buildPlanForSlots(
    [{ kind: "food", listingKey: "restaurant-anchor" }],
    [
      candidate("best", "food", { score: 90 }),
      candidate("anchor", "food", { score: 10 })
    ],
    draft(),
    windowStart,
    windowEnd,
    null
  );

  assert.deepEqual(
    stops.map((stop) => stop.candidate.listing.id),
    ["anchor"]
  );
});

test("stops that would go over budget are skipped", () => {
  const stops = planner.buildPlanForSlots(
    [{ kind: "food" }, { kind: "drinks" }],
    [
      candidate("dinner", "food", { estimatedCostCad: 40 }),
      candidate("bar", "drinks", { estimatedCostCad: 30 })
    ],
    draft(),
    windowStart,
    windowEnd,
    50
  );

  assert.deepEqual(
    stops.map((stop) => stop.candidate.listing.id),
    ["dinner"]
  );
});

test("a place closed for the rest of the window is left out", () => {
  const stops = planner.buildPlanForSlots(
    [{ kind: "food" }, { kind: "drinks" }],
    [
      candidate("dinner", "food", {
        intervals: [{ start: windowStart, end: 22 * 60 }]
      }),
      candidate("early-bar", "drinks", {
        intervals: [{ start: windowStart, end: 19 * 60 + 30 }]
      })
    ],
    draft(),
    windowStart,
    windowEnd,
    null
  );

  assert.deepEqual(
    stops.map((stop) => stop.candidate.listing.id),
    ["dinner"]
  );
});

test("normalizeProposedStops sorts by time and recounts travel", () => {
  const late = { candidate: candidate("b", "drinks"), start: 1200, end: 1260, travelFromPreviousMinutes: null };
  const early = { candidate: candidate("a", "food"), start: 1080, end: 1140, travelFromPreviousMinutes: 99 };

  assert.deepEqual(
    summary(planner.normalizeProposedStops([late, early], "transit")),
    [
      ["a", 1080, 1140, null],
      ["b", 1200, 1260, 20]
    ]
  );
});

function withRandom(value, run) {
  const original = Math.random;
  Math.random = () => value;
  try {
    return run();
  } finally {
    Math.random = original;
  }
}

function typed(id, kind, category, overrides = {}) {
  const base = candidate(id, kind, overrides);
  return { ...base, listing: { ...base.listing, category } };
}

test("near-equal stops take turns instead of the same one winning every time", () => {
  const build = () =>
    planner.buildPlanForSlots(
      [{ kind: "food" }],
      [
        candidate("first", "food", { score: 50 }),
        candidate("close-second", "food", { score: 48 }),
        candidate("far-behind", "food", { score: 40 })
      ],
      draft(),
      windowStart,
      windowEnd,
      null
    ).map((stop) => stop.candidate.listing.id);

  assert.deepEqual(withRandom(0, build), ["first"]);
  assert.deepEqual(withRandom(0.99, build), ["close-second"]);
});

test("a clearly better stop always wins outside surprise mode", () => {
  const ids = withRandom(0.99, () =>
    planner.buildPlanForSlots(
      [{ kind: "food" }],
      [
        candidate("best", "food", { score: 56 }),
        candidate("ok", "food", { score: 50 })
      ],
      draft(),
      windowStart,
      windowEnd,
      null
    ).map((stop) => stop.candidate.listing.id)
  );

  assert.deepEqual(ids, ["best"]);
});

test("a second stop avoids repeating the first stop's type when a fair alternative exists", () => {
  const ids = withRandom(0.99, () =>
    planner.buildPlanForSlots(
      [{ kind: "food" }, { kind: "food" }],
      [
        typed("cafe-a", "food", "Cafe", { score: 60 }),
        typed("cafe-b", "food", "Cafe", { score: 55 }),
        typed("bistro", "food", "Restaurant", { score: 52 })
      ],
      draft(),
      windowStart,
      windowEnd,
      null
    ).map((stop) => stop.candidate.listing.id)
  );

  assert.deepEqual(ids, ["cafe-a", "bistro"]);
});

test("a much stronger match still wins even if it repeats a type", () => {
  const ids = withRandom(0, () =>
    planner.buildPlanForSlots(
      [{ kind: "food" }, { kind: "food" }],
      [
        typed("cafe-a", "food", "Cafe", { score: 80 }),
        typed("cafe-b", "food", "Cafe", { score: 75 }),
        typed("bistro", "food", "Restaurant", { score: 50 })
      ],
      draft(),
      windowStart,
      windowEnd,
      null
    ).map((stop) => stop.candidate.listing.id)
  );

  assert.deepEqual(ids, ["cafe-a", "cafe-b"]);
});

test("getRepeatPenalty matches category or place type, ignoring case", () => {
  const cafe = { category: "Cafe", placeType: "coffee_shop" };
  assert.equal(
    planner.getRepeatPenalty(cafe, [{ category: "cafe" }]),
    planner.REPEAT_TYPE_PENALTY
  );
  assert.equal(
    planner.getRepeatPenalty(cafe, [{ category: "Bakery", placeType: "coffee_shop" }]),
    planner.REPEAT_TYPE_PENALTY
  );
  assert.equal(planner.getRepeatPenalty(cafe, [{ category: "Bar" }]), 0);
  assert.equal(planner.getRepeatPenalty({ category: "" }, [{ category: "" }]), 0);
});
