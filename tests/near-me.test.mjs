import test from "node:test";
import assert from "node:assert/strict";

const { generateOutingPlan } = await import(
  new URL("../lib/outings/generate-plan.ts", import.meta.url).href
);
const { parseOutingDraft, parseStartPoint, withoutStartPoint } = await import(
  new URL("../lib/outings/outing-draft.ts", import.meta.url).href
);
const { getNearMeBonus } = await import(
  new URL("../lib/outings/outing-scoring.ts", import.meta.url).href
);

// Two clusters about 8 km apart: Downtown and St. Vital.
const DOWNTOWN = { latitude: 49.899, longitude: -97.138 };
const ST_VITAL = { latitude: 49.83, longitude: -97.1 };

// 2026-12-04 is a Friday.
function draft(overrides = {}) {
  const parsed = parseOutingDraft({
    planningMode: "solo",
    buildMethod: "surprise",
    outingTypeId: "night-out",
    outingTypeTitle: "Night out",
    date: "2026-12-04",
    startTime: "18:00",
    duration: "3 hours",
    interests: ["sushi"],
    neighbourhoods: [],
    budget: "flexible",
    transportation: "walk",
    alcoholFree: true,
    partySize: 1,
    maxTravelMinutes: 30,
    totalStops: 1,
    ...overrides
  });
  assert.ok(parsed, "test draft should be valid");
  return parsed;
}

function place(id, point, overrides = {}) {
  return {
    type: "restaurant",
    id,
    name: `Place ${id}`,
    category: "Restaurant",
    subtitle: "",
    description: "Dining room",
    neighbourhood: "Somewhere",
    placeType: "restaurant",
    price: "$$",
    priceLevel: 2,
    verification: "verified_venture",
    ...point,
    weeklyHours: { friday: { open: "11:00", close: "23:00" } },
    ...overrides
  };
}

// Downtown places match the "sushi" interest, so they score higher on their own.
const listings = [
  place("dt-1", DOWNTOWN, { description: "Sushi bar" }),
  place("dt-2", { latitude: 49.8995, longitude: -97.1385 }, { description: "Sushi counter" }),
  place("sv-1", ST_VITAL),
  place("sv-2", { latitude: 49.8305, longitude: -97.1005 })
];

const firstStopId = (result) => result.plan.stops[0].listing.id;

test("parseStartPoint keeps Winnipeg points, rounded to about 100 m", () => {
  assert.deepEqual(
    parseStartPoint({ latitude: 49.89951234, longitude: -97.13849876 }),
    { latitude: 49.9, longitude: -97.138 }
  );
  assert.equal(parseStartPoint({ latitude: 43.65, longitude: -79.38 }), null); // Toronto
  assert.equal(parseStartPoint({ latitude: "49.9", longitude: -97.1 }), null);
  assert.equal(parseStartPoint({ latitude: Number.NaN, longitude: -97.1 }), null);
  assert.equal(parseStartPoint(null), null);
});

test("drafts carry a start point only when it is valid", () => {
  assert.deepEqual(draft({ startPoint: ST_VITAL }).startPoint, ST_VITAL);
  assert.equal(draft({ startPoint: { latitude: 0, longitude: 0 } }).startPoint, null);
  assert.equal(draft().startPoint, null);
});

test("withoutStartPoint drops the location for anything stored", () => {
  const stored = withoutStartPoint(draft({ startPoint: ST_VITAL }));
  assert.equal(stored.startPoint, null);
  assert.equal(stored.date, "2026-12-04");
});

test("near places score higher than far ones; no location means no change", () => {
  const near = draft({ startPoint: ST_VITAL });
  assert.ok(getNearMeBonus(listings[2], near) > 5);
  assert.ok(getNearMeBonus(listings[0], near) < 0);
  assert.equal(getNearMeBonus(listings[0], draft()), 0);
});

test("Near me holds despite the builder's random variety", () => {
  for (let run = 0; run < 30; run += 1) {
    const result = generateOutingPlan(draft({ startPoint: ST_VITAL }), listings);
    assert.match(firstStopId(result), /^sv-/);
  }
});

test("with Near me in St. Vital the first stop is in St. Vital", () => {
  const result = generateOutingPlan(draft({ startPoint: ST_VITAL }), listings);
  assert.equal(result.ok, true);
  assert.match(firstStopId(result), /^sv-/);
  assert.equal(result.plan.stops[0].reason, "Close to where you are now.");
  // The location is not part of the plan (plans are saved and shared).
  assert.equal(JSON.stringify(result.plan).includes("startPoint"), false);
});

test("Near me with nothing in reach still builds a plan", () => {
  // Far west edge of the area box: nothing within 30 min on foot.
  const result = generateOutingPlan(
    draft({ startPoint: { latitude: 49.9, longitude: -97.55 } }),
    listings
  );
  assert.equal(result.ok, true);
  assert.equal(result.plan.stops.length, 1);
});

test("minutes from you: only with a start point and a mapped stop", async () => {
  const { getMinutesFromStartPoint } = await import(
    new URL("../lib/outings/travel-estimate.ts", import.meta.url).href
  );
  const nearby = { latitude: 49.835, longitude: -97.1 };
  const minutes = getMinutesFromStartPoint(ST_VITAL, nearby, "Walk");
  assert.ok(minutes >= 3 && minutes <= 15, `got ${minutes}`);
  assert.equal(getMinutesFromStartPoint(null, nearby, "Walk"), null);
  assert.equal(getMinutesFromStartPoint(ST_VITAL, { latitude: null, longitude: null }, "Walk"), null);
});
