import assert from "node:assert/strict";
import test from "node:test";

import { draftForSavedPlan } from "../lib/outings/outing-draft.ts";

const basePlan = {
  planId: "p1",
  generatedAt: "2026-12-10T12:00:00Z",
  title: "Date night in Exchange District",
  date: "2026-12-12",
  requestedStartTime: "18:00",
  requestedDuration: "3-4 hours",
  transportation: "Walking",
  alcoholFree: false,
  planningMode: "group",
  partySize: 2,
  estimatedTotalCad: 100,
  stops: [{}, {}],
  warnings: [],
  candidateCount: 10
};

test("uses the stored builder answers when the saved plan has them", () => {
  const sourceDraft = {
    planningMode: "solo",
    buildMethod: "surprise",
    outingTypeId: "solo-outing",
    outingTypeTitle: "Solo outing",
    date: "2026-12-12",
    startTime: "18:00",
    duration: "2 hours",
    interests: ["music"],
    neighbourhoods: ["Osborne Village"],
    budget: "under-40",
    transportation: "Walking",
    alcoholFree: false,
    totalStops: 2
  };
  const draft = draftForSavedPlan({ ...basePlan, sourceDraft });
  assert.equal(draft.outingTypeId, "solo-outing");
  assert.deepEqual(draft.interests, ["music"]);
  assert.equal(draft.budget, "under-40");
});

test("rebuilds answers from an older saved plan", () => {
  const draft = draftForSavedPlan(basePlan);
  assert.ok(draft);
  assert.equal(draft.outingTypeTitle, "Date night");
  assert.equal(draft.planningMode, "group");
  assert.equal(draft.partySize, 2);
  assert.equal(draft.totalStops, 2);
  assert.equal(draft.buildMethod, "surprise");
  assert.equal(draft.budget, "flexible");
});

test("falls back to surprise when an anchor or mix plan lost its details", () => {
  assert.equal(
    draftForSavedPlan({ ...basePlan, buildMethod: "anchor" }).buildMethod,
    "surprise"
  );
  assert.equal(
    draftForSavedPlan({
      ...basePlan,
      buildMethod: "mix",
      requestedMix: { food: 1, events: 1, drinks: 0 }
    }).buildMethod,
    "mix"
  );
});
