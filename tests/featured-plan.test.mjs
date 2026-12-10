import test from "node:test";
import assert from "node:assert/strict";

const { buildFeaturedOutingPlan, getFeaturedPlanId } = await import(
  new URL("../lib/outings/featured-plan.ts", import.meta.url).href
);

// No map positions, so each hop between stops counts as 20 minutes.
function place(id, overrides = {}) {
  return { type: "restaurant", id, slug: id, name: id, category: "Restaurant", price: "$$", ...overrides };
}

function event(id, startAt, endAt, overrides = {}) {
  return { type: "event", id, slug: id, name: id, category: "Music", price: "Price unavailable", startAt, endAt, ...overrides };
}

function outing(stops) {
  return {
    id: "abc",
    title: "Exchange date night",
    description: null,
    sponsorName: null,
    startsOn: "2026-12-07",
    endsOn: "2026-12-13",
    stops: stops.map((listing, index) => ({ listing, note: index === 0 ? "Ask for the patio" : null }))
  };
}

const context = { todayKey: "2026-12-10", nowMinutes: 12 * 60, generatedAt: "2026-12-10T17:00:00Z" };

function times(plan) {
  return plan.stops.map((stop) => [stop.listing.id, stop.startTime, stop.endTime, stop.travelFromPreviousMinutes]);
}

test("the event keeps its real time; stops before and after fit around it", () => {
  // 7:30 p.m. to 9:30 p.m. Winnipeg time (UTC-5).
  const plan = buildFeaturedOutingPlan(
    outing([place("dinner"), event("show", "2026-12-12T19:30:00-05:00", "2026-12-12T21:30:00-05:00"), place("bar", { placeType: "bar_pub" })]),
    context
  );

  assert.equal(plan.date, "2026-12-12");
  assert.deepEqual(times(plan), [
    ["dinner", "5:55 PM", "7:10 PM", null],
    ["show", "7:30 PM", "9:30 PM", 20],
    ["bar", "9:50 PM", plan.stops[2].endTime, 20]
  ]);
  assert.equal(plan.requestedStartTime, "17:55");
  assert.equal(plan.planId, getFeaturedPlanId("abc", "2026-12-12"));
});

test("with no event it starts like a ready-made plan: 6 p.m. tonight", () => {
  const plan = buildFeaturedOutingPlan(outing([place("a"), place("b")]), context);

  assert.equal(plan.date, "2026-12-10");
  assert.deepEqual(times(plan), [
    ["a", "6:00 PM", "7:15 PM", null],
    ["b", "7:35 PM", "8:50 PM", 20]
  ]);
  assert.equal(plan.requestedDuration, "3 hours");
});

test("late at night, a plan with no event moves to tomorrow", () => {
  const plan = buildFeaturedOutingPlan(outing([place("a"), place("b")]), { ...context, nowMinutes: 22 * 60 });
  assert.equal(plan.date, "2026-12-11");
  assert.equal(plan.stops[0].startTime, "6:00 PM");
});

test("the plan is complete, keeps the admin's notes, and adds up known prices", () => {
  const plan = buildFeaturedOutingPlan(
    outing([place("a"), event("show", "2026-12-12T19:30:00-05:00", undefined, { minimumPriceCad: 25 })]),
    context
  );

  assert.equal(plan.planStatus, "complete");
  assert.equal(plan.actualStopCount, 2);
  assert.deepEqual(plan.actualMix, { food: 1, events: 1, drinks: 0 });
  assert.equal(plan.stops[0].reason, "Ask for the patio");
  assert.equal(plan.stops[1].reason, "Part of this week's featured outing.");
  assert.equal(plan.stops[1].durationMinutes, 120);
  assert.equal(plan.title, "Exchange date night");
});
