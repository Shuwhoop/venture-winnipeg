import assert from "node:assert/strict";
import test from "node:test";

import {
  areaProgress,
  exploredAreas,
  memberSince,
  nextPlan,
  recentVisits,
  tasteChips,
  visitedLabel
} from "../lib/profile-summary.ts";

const visit = (key, area, visitedAt) => ({
  visitId: `${key}-${visitedAt}`,
  listingKey: key,
  listingSnapshot: { neighbourhood: area, name: key },
  visitedAt
});

test("explored areas are unique, newest first, and skip plain Winnipeg", () => {
  const visits = [
    visit("a", "Osborne Village", "2026-11-01T20:00:00Z"),
    visit("b", "The Forks", "2026-12-01T20:00:00Z"),
    visit("c", "osborne village", "2026-12-05T20:00:00Z"),
    visit("d", "Winnipeg", "2026-12-06T20:00:00Z")
  ];
  assert.deepEqual(exploredAreas(visits), ["osborne village", "The Forks"]);
});

test("area progress counts popular areas and suggests a preferred one first", () => {
  const popular = ["Downtown", "The Forks", "Corydon"];
  assert.deepEqual(areaProgress(["the forks"], popular, ["Wolseley"]), {
    visited: 1,
    total: 3,
    nextToTry: "Wolseley"
  });
  assert.equal(areaProgress(["Downtown"], popular).nextToTry, "The Forks");
  assert.equal(areaProgress(popular, popular).nextToTry, null);
});

test("next plan is the soonest one today or later", () => {
  const plan = (planId, date, time) => ({ planId, date, requestedStartTime: time });
  const plans = [
    plan("old", "2026-12-01", "19:00"),
    plan("later", "2026-12-12", "19:00"),
    plan("soon", "2026-12-12", "18:00"),
    plan("bad", "someday", "18:00")
  ];
  assert.equal(nextPlan(plans, "2026-12-09").planId, "soon");
  assert.equal(nextPlan(plans, "2026-12-13"), null);
});

test("recent visits keep one per listing", () => {
  const visits = [
    visit("a", "X", "2026-12-01T00:00:00Z"),
    visit("a", "X", "2026-12-03T00:00:00Z"),
    visit("b", "X", "2026-12-02T00:00:00Z")
  ];
  const result = recentVisits(visits);
  assert.deepEqual(result.map((v) => v.listingKey), ["a", "b"]);
  assert.equal(result[0].visitedAt, "2026-12-03T00:00:00Z");
});

test("member since shows the year only for past years", () => {
  const now = new Date("2026-12-09T18:00:00Z");
  assert.equal(memberSince("2026-03-15T18:00:00Z", now), "Exploring since March");
  assert.equal(memberSince("2025-07-15T18:00:00Z", now), "Exploring since July 2025");
  assert.equal(memberSince(null, now), null);
});

test("visited label uses Winnipeg days", () => {
  const now = new Date("2026-12-09T18:00:00Z");
  assert.equal(visitedLabel("2026-12-09T15:00:00Z", now), "Today");
  assert.equal(visitedLabel("2026-12-08T18:00:00Z", now), "Yesterday");
  assert.equal(visitedLabel("2026-12-06T18:00:00Z", now), "3 days ago");
  assert.equal(visitedLabel("2026-11-28T18:00:00Z", now), "Nov 28");
});

test("taste chips mix interests, budget and alcohol-free without repeats", () => {
  const chips = tasteChips({
    interests: ["Live music", "Patios"],
    outingStyles: ["Patios"],
    cuisines: [],
    dietaryNeeds: [],
    accessibilityNeeds: [],
    preferredNeighbourhoods: [],
    defaultBudget: "under-40",
    defaultTransport: "any",
    defaultGroupSize: 2,
    alcoholFree: true,
    likesFreeEvents: false,
    likesNightlife: false,
    likesOutdoors: false,
    likesDateIdeas: false
  });
  assert.deepEqual(chips, ["Live music", "Patios", "Under $40", "Alcohol-free"]);
});
