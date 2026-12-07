import assert from "node:assert/strict";
import test from "node:test";

import {
  buildWeekSchedule,
  describeEventTimeOnDay,
  isEventOnDay,
  winnipegDayKey
} from "../lib/today-schedule.ts";

// Mon Dec 7 2026, 2:00 p.m. in Winnipeg (UTC-5).
const NOW = Date.parse("2026-12-07T14:00:00-05:00");

function event(id, startAt, endAt) {
  return { id, name: id, type: "event", startAt, endAt };
}

test("day keys use Winnipeg time, not UTC", () => {
  // 11 p.m. Winnipeg is already the next day in UTC.
  assert.equal(winnipegDayKey(Date.parse("2026-12-07T23:00:00-05:00")), "2026-12-07");
  assert.equal(winnipegDayKey(Date.parse("2026-12-08T00:30:00-05:00")), "2026-12-08");
});

test("week schedule labels days and places events on the right day", () => {
  const events = [
    event("tonight", "2026-12-07T19:00:00-05:00"),
    event("late", "2026-12-07T23:30:00-05:00"),
    event("tomorrow", "2026-12-08T17:00:00-05:00"),
    event("ended", "2026-12-07T09:00:00-05:00", "2026-12-07T11:00:00-05:00"),
    event("next-week", "2026-12-20T17:00:00-05:00")
  ];
  const days = buildWeekSchedule(events, NOW);

  assert.equal(days.length, 7);
  assert.deepEqual(days.map((day) => day.label).slice(0, 3), ["Today", "Tomorrow", "Wed"]);
  assert.equal(days[0].key, "2026-12-07");
  assert.equal(days[6].key, "2026-12-13");
  assert.deepEqual(days[0].events.map((e) => e.id), ["tonight", "late"]);
  assert.deepEqual(days[1].events.map((e) => e.id), ["tomorrow"]);
  assert.ok(days.every((day) => !day.events.some((e) => e.id === "next-week")));
});

test("multi-day events show on each day, after that day's own events", () => {
  const market = event("market", "2026-12-05T10:00:00-05:00", "2026-12-20T18:00:00-05:00");
  const show = event("show", "2026-12-09T20:00:00-05:00");
  const days = buildWeekSchedule([market, show], NOW);

  assert.ok(days.every((day) => day.events.some((e) => e.id === "market")));
  assert.deepEqual(days[2].events.map((e) => e.id), ["show", "market"]);
});

test("an event still running now counts for today", () => {
  const running = event("running", "2026-12-07T13:00:00-05:00", "2026-12-07T16:00:00-05:00");
  assert.equal(isEventOnDay(running, "2026-12-07", NOW), true);
  assert.equal(describeEventTimeOnDay(running, "2026-12-07", NOW), "On now · until 4:00 p.m.");
});

test("time text for upcoming and long-running events", () => {
  const later = event("later", "2026-12-07T19:00:00-05:00");
  assert.equal(describeEventTimeOnDay(later, "2026-12-07", NOW), "7:00 p.m.");

  const market = event("market", "2026-12-05T10:00:00-05:00", "2026-12-20T18:00:00-05:00");
  assert.equal(describeEventTimeOnDay(market, "2026-12-09", NOW), "Runs until Dec 20");
});
