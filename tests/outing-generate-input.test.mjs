import test from "node:test";
import assert from "node:assert/strict";

const { validateGenerateOutingShape, isCalendarDate } = await import(
  new URL("../lib/api/request-validation.ts", import.meta.url).href
);
const { parseOutingDraft } = await import(
  new URL("../lib/outings/outing-draft.ts", import.meta.url).href
);
const { parseClockTime, parseDurationHours } = await import(
  new URL("../lib/outings/scheduling.ts", import.meta.url).href
);
const { buildRequestedSlots } = await import(
  new URL("../lib/outings/stop-sequence.ts", import.meta.url).href
);

// What the outing builder sends to /api/outings/generate.
function request(overrides = {}) {
  return {
    planningMode: "group",
    buildMethod: "surprise",
    outingTypeId: "night-out",
    outingTypeTitle: "Night out",
    date: "2026-12-19",
    startTime: "18:30",
    duration: "3 hours",
    interests: ["live music"],
    neighbourhoods: ["Exchange District"],
    budget: "under-80",
    transportation: "walk",
    alcoholFree: false,
    partySize: 4,
    maxTravelMinutes: 20,
    totalStops: 3,
    ...overrides
  };
}

// Both checks the route runs, in order: shape first, then the draft parser.
function accepted(body) {
  return validateGenerateOutingShape(body).ok && parseOutingDraft(body) !== null;
}

test("a normal request passes both checks", () => {
  assert.equal(accepted(request()), true);
  assert.equal(accepted(request({ buildMethod: "mix", stopMix: { food: 1, events: 1, drinks: 1 } })), true);
  assert.equal(accepted(request({ buildMethod: "anchor", anchorListingKey: "event:abc" })), true);
});

test("each required field missing, blank or too long is refused", () => {
  for (const field of ["outingTypeId", "outingTypeTitle", "date", "startTime", "duration", "transportation"]) {
    assert.equal(validateGenerateOutingShape(request({ [field]: undefined })).ok, false, `${field} missing`);
    assert.equal(validateGenerateOutingShape(request({ [field]: "   " })).ok, false, `${field} blank`);
    assert.equal(validateGenerateOutingShape(request({ [field]: "x".repeat(500) })).ok, false, `${field} long`);
  }
  for (const body of [null, [], "outing", 42]) {
    assert.equal(validateGenerateOutingShape(body).ok, false);
  }
});

test("dates must be real calendar days", () => {
  for (const date of ["2026-12-19", "2028-02-29", "2026-01-01"]) {
    assert.equal(isCalendarDate(date), true, date);
    assert.equal(accepted(request({ date })), true, date);
  }
  for (const date of ["2026-02-31", "2026-13-01", "2026-00-10", "2027-02-29", "0000-01-01", "9999-12-31", "2026-1-5", "19-12-2026", "2026-12-19T00:00"]) {
    assert.equal(isCalendarDate(date), false, date);
    assert.equal(validateGenerateOutingShape(request({ date })).ok, false, date);
    assert.equal(parseOutingDraft(request({ date })), null, date);
  }
});

test("start times must be real 24-hour clock times", () => {
  assert.equal(parseClockTime("00:00"), 0);
  assert.equal(parseClockTime("23:59"), 1439);
  for (const time of ["24:00", "19:60", "7:30", "7:30 PM", "1930"]) {
    assert.equal(parseClockTime(time), null, time);
  }
  assert.equal(validateGenerateOutingShape(request({ startTime: "7:30" })).ok, false);
});

test("length is kept between 2 and 6 hours", () => {
  assert.equal(parseDurationHours("all night"), 3);
  assert.equal(parseDurationHours("0 hours"), 2);
  assert.equal(parseDurationHours("99 hours"), 6);
  assert.equal(parseDurationHours("4 hours"), 4);
});

test("lists are capped at their limits", () => {
  const list = (n) => Array.from({ length: n }, (_, i) => `item ${i}`);
  const cases = [
    ["interests", 50],
    ["neighbourhoods", 150],
    ["mustIncludeTerms", 8],
    ["avoidTerms", 8],
    ["visitedListingKeys", 1000],
    ["visitedEventOccurrenceKeys", 1000]
  ];
  for (const [field, max] of cases) {
    assert.equal(validateGenerateOutingShape(request({ [field]: list(max) })).ok, true, `${field} at ${max}`);
    assert.equal(validateGenerateOutingShape(request({ [field]: list(max + 1) })).ok, false, `${field} over ${max}`);
  }
  assert.equal(validateGenerateOutingShape(request({ interests: ["ok", 5] })).ok, false);
  assert.equal(validateGenerateOutingShape(request({ interests: ["x".repeat(101)] })).ok, false);
});

test("numbers outside the supported range are refused", () => {
  for (const overrides of [
    { partySize: 0 }, { partySize: 51 }, { partySize: "4" }, { partySize: Number.NaN },
    { maxTravelMinutes: -1 }, { maxTravelMinutes: 181 },
    { totalStops: 0 }, { totalStops: 6 },
    { allowedKinds: ["food", "event", "drinks", "food"] }
  ]) {
    assert.equal(validateGenerateOutingShape(request(overrides)).ok, false, JSON.stringify(overrides));
  }
});

test("accepted numbers are tightened to what the planner supports", () => {
  const solo = parseOutingDraft(request({ planningMode: "solo", partySize: 9 }));
  assert.equal(solo.partySize, 1);
  assert.equal(parseOutingDraft(request({ partySize: 40 })).partySize, 12);
  assert.equal(parseOutingDraft(request({ partySize: 1 })).partySize, 2);
  assert.equal(parseOutingDraft(request({ maxTravelMinutes: 0 })).maxTravelMinutes, 5);
  assert.equal(parseOutingDraft(request({ maxTravelMinutes: 180 })).maxTravelMinutes, 90);
  assert.equal(parseOutingDraft(request({ totalStops: 4.6 })).totalStops, 5);
});

test("no plan ever has more than 5 stops", () => {
  const big = parseOutingDraft(request({ buildMethod: "mix", stopMix: { food: 99, events: 99, drinks: 99 } }));
  assert.deepEqual(big.stopMix, { food: 5, events: 5, drinks: 5 });
  assert.equal(buildRequestedSlots(big, [], null).length, 5);

  const anchored = parseOutingDraft(request({ buildMethod: "anchor", anchorListingKey: "event:x", stopMix: { food: 5, events: 5, drinks: 5 } }));
  assert.ok(buildRequestedSlots(anchored, [], { kind: "event", listingKey: "event:x" }).length <= 5);
});

test("alcohol-free removes drinks everywhere", () => {
  const draft = parseOutingDraft(request({ alcoholFree: true, buildMethod: "mix", stopMix: { food: 1, events: 1, drinks: 3 }, allowedKinds: ["drinks", "food"] }));
  assert.equal(draft.stopMix.drinks, 0);
  assert.deepEqual(draft.allowedKinds, ["food"]);
  assert.ok(!buildRequestedSlots(draft, [], null).some((slot) => slot.kind === "drinks"));
});

test("requests that can't make a plan are refused", () => {
  assert.equal(parseOutingDraft(request({ buildMethod: "mix", stopMix: { food: 0, events: 0, drinks: 0 } })), null);
  assert.equal(parseOutingDraft(request({ buildMethod: "anchor" })), null);
  assert.equal(parseOutingDraft(request({ buildMethod: "anchor", anchorListingKey: "   " })), null);
  assert.equal(parseOutingDraft(request({ allowedKinds: ["drinks"], alcoholFree: true })), null);
  assert.equal(parseOutingDraft(request({ budget: "millionaire" })), null);
  assert.equal(parseOutingDraft(request({ alcoholFree: "yes" })), null);
});

test("unknown choices fall back to safe defaults", () => {
  const draft = parseOutingDraft(request({
    planningMode: "crowd",
    buildMethod: "chaos",
    discoveryPreference: "anything",
    soloVibe: "loud",
    groupVibe: "<script>",
    allowedKinds: ["food", "food", "casino"],
    mustIncludeTerms: ["  jazz  ", "", "   "]
  }));
  assert.equal(draft.planningMode, "solo");
  assert.equal(draft.buildMethod, "surprise");
  assert.equal(draft.discoveryPreference, "best");
  assert.equal(draft.soloVibe, null);
  assert.equal(draft.groupVibe, null);
  assert.deepEqual(draft.allowedKinds, ["food"]);
  assert.deepEqual(draft.mustIncludeTerms, ["jazz"]);
});
