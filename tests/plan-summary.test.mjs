import test from "node:test";
import assert from "node:assert/strict";

const summaryModule = await import(
  new URL("../lib/outings/plan-summary.ts", import.meta.url).href
);

function draft(overrides = {}) {
  return {
    outingTypeTitle: "Date night",
    buildMethod: "mix",
    anchorListingName: null,
    neighbourhoods: [],
    mustIncludeTerms: [],
    discoveryPreference: "mix",
    ...overrides
  };
}

function proposed(id, kind, overrides = {}) {
  const { listing = {}, ...rest } = overrides;
  return {
    candidate: {
      listing: {
        type: kind === "event" ? "event" : "restaurant",
        id,
        name: id,
        category: kind,
        neighbourhood: "Exchange District",
        ...listing
      },
      kind,
      score: 50,
      intervals: [],
      estimatedCostCad: 20,
      matchedInterests: [],
      ...rest
    },
    start: 18 * 60,
    end: 19 * 60,
    travelFromPreviousMinutes: null
  };
}

test("planned stops get order, clock times, duration and a reason", () => {
  const [stop] = summaryModule.toPlannedStops(
    [proposed("dinner", "food")],
    draft()
  );

  assert.equal(stop.order, 1);
  assert.equal(stop.kind, "food");
  assert.equal(stop.durationMinutes, 60);
  assert.equal(stop.estimatedCostCad, 20);
  assert.equal(stop.listing.id, "dinner");
  assert.equal(typeof stop.startTime, "string");
  assert.equal(stop.reason, "Fits the route timing and travel plan.");
});

test("title uses the anchor, then a single neighbourhood, then Winnipeg", () => {
  const stops = [proposed("a", "food"), proposed("b", "drinks")];
  assert.equal(
    summaryModule.getPlanTitle(
      draft({ buildMethod: "anchor", anchorListingName: "The Forks" }),
      stops
    ),
    "Date night around The Forks"
  );
  assert.equal(
    summaryModule.getPlanTitle(draft(), stops),
    "Date night in Exchange District"
  );
  assert.equal(
    summaryModule.getPlanTitle(draft(), [
      stops[0],
      proposed("c", "drinks", { listing: { neighbourhood: "Osborne" } })
    ]),
    "Date night in Winnipeg"
  );
});

test("a complete plan adds up costs and has no warnings", () => {
  const d = draft();
  const stops = summaryModule.toPlannedStops(
    [proposed("dinner", "food"), proposed("bar", "drinks")],
    d
  );
  const summary = summaryModule.summarizePlan(
    stops,
    [{ kind: "food" }, { kind: "drinks" }],
    d
  );

  assert.equal(summary.planStatus, "complete");
  assert.equal(summary.estimatedTotalCad, 40);
  assert.deepEqual(summary.warnings, []);
  assert.equal(summary.requestedStopCount, 2);
  assert.equal(summary.missingStopCount, 0);
  assert.equal(summary.stopKindDiversity, 2);
  assert.equal(summary.neighbourhoodDiversity, 1);
});

test("a partial plan leads with the shortfall and names missing kinds", () => {
  const d = draft({ discoveryPreference: "new-only" });
  const stops = summaryModule.toPlannedStops(
    [proposed("dinner", "food", { estimatedCostCad: null })],
    d
  );
  const summary = summaryModule.summarizePlan(
    stops,
    [{ kind: "food" }, { kind: "event" }],
    d
  );

  assert.equal(summary.planStatus, "partial");
  assert.equal(summary.estimatedTotalCad, null);
  assert.equal(summary.missingStopCount, 1);
  assert.deepEqual(summary.warnings, [
    "Venture built 1 of 2 requested stops. Widen the area, travel limit, time window, or budget to complete the route.",
    "Venture found 0 of 1 requested event stop inside the verified time and travel window.",
    "At least one listing does not have a confirmed numeric price, so the total is incomplete.",
    "Only 1 new match fits this route. Broaden the area, time, or allow one familiar stop for more options."
  ]);
});

test("an empty plan says nothing matched; missing must-include terms are named", () => {
  const summary = summaryModule.summarizePlan(
    [],
    [{ kind: "food" }],
    draft({ mustIncludeTerms: ["pierogi"] })
  );

  assert.equal(summary.planStatus, "empty");
  assert.equal(
    summary.warnings[0],
    "No verified listings matched the selected date, time, hours, categories, and preferences."
  );
  assert.ok(
    summary.warnings.includes("Venture could not confidently include: pierogi.")
  );
});

