import assert from "node:assert/strict";
import test from "node:test";

import {
  formatMix,
  getBudgetLabel,
  getMixTotal,
  getStepContent,
  parsePreferenceTerms,
  textRequestsSomewhereNew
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

test("step copy responds to the selected build method", () => {
  const anchorStep = getStepContent(3, "group", "anchor");
  const mixStep = getStepContent(3, "solo", "mix");

  assert.equal(anchorStep.title, "Where does the outing begin?");
  assert.equal(mixStep.title, "Choose your exact stop mix");
});

test("budget labels use the canonical option copy", () => {
  assert.equal(getBudgetLabel("free"), "Free");
  assert.equal(getBudgetLabel("under-80"), "Under $80");
  assert.equal(getBudgetLabel("flexible"), "Flexible");
});

