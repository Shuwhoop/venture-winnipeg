import assert from "node:assert/strict";
import test from "node:test";

import {
  formatMix,
  getBudgetLabel,
  getMixTotal,
  parsePreferenceTerms,
  textRequestsSomewhereNew,
  clampWindow,
  formatClock,
  formatWindow,
  formatLength,
  toDurationText,
  toTimeValue,
  fromTimeValue,
  getDayOptions,
  formatDayLabel,
  lineupToDraft,
  makeLineup,
  getOccasion,
  partySizeFor,
  travelMinutesFor
} from "../app/build-outing/builder-model.ts";

test("preference terms are trimmed, unique, and capped", () => {
  const terms = parsePreferenceTerms(
    "ramen, live music, ramen, comedy, patios, markets, art, sports, gaming, extra"
  );

  assert.deepEqual(terms, [
    "ramen",
    "live music",
    "comedy",
    "patios",
    "markets",
    "art",
    "sports",
    "gaming"
  ]);
});

test("stop mix helpers describe the selected route", () => {
  const mix = {
    food: 1,
    events: 2,
    drinks: 0
  };

  assert.equal(getMixTotal(mix), 3);
  assert.equal(formatMix(mix), "1 food • 2 events");
  assert.equal(
    formatMix({ food: 0, events: 0, drinks: 0 }),
    "No extra stops"
  );
});

test("new-discovery language is recognized", () => {
  assert.equal(
    textRequestsSomewhereNew("Take me somewhere I haven’t gone"),
    true
  );
  assert.equal(
    textRequestsSomewhereNew("I want my usual favourite"),
    false
  );
});

test("budget labels use the canonical option copy", () => {
  assert.equal(getBudgetLabel("free"), "Free");
  assert.equal(getBudgetLabel("under-80"), "Under $80");
  assert.equal(getBudgetLabel("flexible"), "Any price");
});


test("time window keeps 2 to 6 hours and stays on the 10 am to 2 am track", () => {
  assert.deepEqual(clampWindow({ start: 1080, end: 1095 }, "end"), { start: 975, end: 1095 });
  assert.deepEqual(clampWindow({ start: 1080, end: 1500 }, "end"), { start: 1140, end: 1500 });
  assert.deepEqual(clampWindow({ start: 1200, end: 1260 }, "start"), { start: 1200, end: 1320 });
  assert.deepEqual(clampWindow({ start: 500, end: 900 }, "start"), { start: 600, end: 900 });
  assert.deepEqual(clampWindow({ start: 1430, end: 1600 }, "start"), { start: 1425, end: 1560 });
  assert.deepEqual(clampWindow({ start: 1087, end: 1293 }, "start"), { start: 1080, end: 1290 });
});

test("clock, length and duration text", () => {
  assert.equal(formatClock(1080), "6:00 pm");
  assert.equal(formatClock(1290), "9:30 pm");
  assert.equal(formatClock(1500), "1:00 am");
  assert.equal(formatClock(720), "12:00 pm");
  assert.equal(formatWindow(1080, 1290), "6:00 – 9:30 pm");
  assert.equal(formatWindow(660, 840), "11:00 am – 2:00 pm");
  assert.equal(formatWindow(1320, 1500), "10:00 pm – 1:00 am");
  assert.equal(toTimeValue(1095), "18:15");
  assert.equal(toTimeValue(1500), "01:00");
  assert.equal(fromTimeValue("18:30"), 1110);
  assert.equal(fromTimeValue("25:00"), null);
  assert.equal(formatLength(210), "3 h 30 min");
  assert.equal(formatLength(180), "3 h");
  assert.equal(toDurationText(210), "3.5 hours");
  assert.equal(toDurationText(195), "3.25 hours");
});

test("day strip starts today and crosses month ends", () => {
  const days = getDayOptions("2026-12-30", 4);

  assert.deepEqual(days.map((day) => day.key), ["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"]);
  assert.equal(days[0].top, "Today");
  assert.equal(days[1].top, "Thu");
  assert.equal(days[2].day, 1);
  assert.equal(formatDayLabel("2026-12-12"), "Sat, Dec 12");
});

test("a lineup becomes a mix, or an anchor plan around the picked stop", () => {
  const slots = makeLineup(["food", "event", "drinks"]);

  assert.deepEqual(lineupToDraft(slots, null), {
    buildMethod: "mix",
    stopMix: { food: 1, events: 1, drinks: 1 },
    totalStops: 3,
    allowedKinds: ["food", "event", "drinks"]
  });
  assert.deepEqual(lineupToDraft(slots, "event-2"), {
    buildMethod: "anchor",
    stopMix: { food: 1, events: 0, drinks: 1 },
    totalStops: 3,
    allowedKinds: ["food", "event", "drinks"]
  });
  assert.equal(lineupToDraft(slots, "missing").buildMethod, "mix");
});

test("occasions set the party size and travel follows transport", () => {
  assert.equal(partySizeFor(getOccasion("date"), 5), 2);
  assert.equal(partySizeFor(getOccasion("just-me"), 5), 1);
  assert.equal(partySizeFor(getOccasion("friends"), 1), 2);
  assert.equal(partySizeFor(getOccasion("friends"), 30), 12);
  assert.equal(getOccasion("nope"), null);
  assert.equal(travelMinutesFor("Walking"), 10);
  assert.equal(travelMinutesFor("Unknown"), 25);
});
