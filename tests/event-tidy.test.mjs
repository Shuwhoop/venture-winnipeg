import assert from "node:assert/strict";
import test from "node:test";

import {
  buildEventTidyReport,
  findDuplicateEventGroups,
  isEventOver,
  normalizeEventTitle
} from "../lib/admin/event-tidy.ts";

const now = new Date("2026-12-13T12:00:00-05:00");

function event(overrides) {
  return {
    id: overrides.id,
    title: "Show",
    status: "published",
    startAt: "2026-12-20T19:30:00-05:00",
    endAt: null,
    expiresAt: null,
    venueId: "venue-1",
    venueName: "Hall",
    ...overrides
  };
}

test("an event is over after its end, its start if no end, or its expiry", () => {
  assert.equal(isEventOver(event({ id: "a", startAt: "2026-12-12T19:00:00-05:00" }), now), true);
  assert.equal(
    isEventOver(event({ id: "b", startAt: "2026-12-13T10:00:00-05:00", endAt: "2026-12-13T14:00:00-05:00" }), now),
    false
  );
  assert.equal(isEventOver(event({ id: "c", expiresAt: "2026-12-13T11:00:00-05:00" }), now), true);
  assert.equal(isEventOver(event({ id: "d" }), now), false);
});

test("finished events still marked published are listed", () => {
  const report = buildEventTidyReport(
    [
      event({ id: "over", startAt: "2026-12-10T19:00:00-05:00" }),
      event({ id: "over-draft", status: "draft", startAt: "2026-12-10T19:00:00-05:00" }),
      event({ id: "future" })
    ],
    now
  );
  assert.deepEqual(report.overButLive.map((item) => item.id), ["over"]);
});

test("drafts starting within 14 days are listed, soonest first", () => {
  const report = buildEventTidyReport(
    [
      event({ id: "later", status: "draft", startAt: "2027-01-20T19:00:00-05:00" }),
      event({ id: "soon-2", status: "draft", startAt: "2026-12-26T19:00:00-05:00", venueId: "v2", title: "B" }),
      event({ id: "soon-1", status: "draft", startAt: "2026-12-18T19:00:00-05:00", venueId: "v3", title: "A" }),
      event({ id: "live", startAt: "2026-12-18T19:00:00-05:00", title: "C", venueId: "v4" })
    ],
    now
  );
  assert.deepEqual(report.upcomingDrafts.map((item) => item.id), ["soon-1", "soon-2"]);
});

test("same venue at the same time, or same title on the same day, are duplicates", () => {
  const groups = findDuplicateEventGroups([
    event({ id: "1", title: "The Nutcracker" }),
    event({ id: "2", title: "Nutcracker (RWB)", startAt: "2026-12-20T19:30:00-05:00" }),
    event({ id: "3", title: "nutcracker!", venueId: "other", startAt: "2026-12-20T14:00:00-05:00" }),
    event({ id: "4", title: "The Nutcracker", startAt: "2026-12-21T19:30:00-05:00" })
  ]);
  assert.deepEqual(groups.map((group) => group.map((item) => item.id)), [["3", "1", "2"]]);
});

test("repeat performances on different days are not duplicates", () => {
  const groups = findDuplicateEventGroups([
    event({ id: "1", startAt: "2026-12-18T19:30:00-05:00" }),
    event({ id: "2", startAt: "2026-12-19T19:30:00-05:00" }),
    event({ id: "3", startAt: "2026-12-19T14:00:00-05:00", title: "Matinee", venueId: "venue-1" })
  ]);
  assert.deepEqual(groups, []);
});

test("hidden, finished and cancelled events are left out of duplicate checks", () => {
  const report = buildEventTidyReport(
    [
      event({ id: "1" }),
      event({ id: "2", status: "archived" }),
      event({ id: "3", status: "expired" })
    ],
    now
  );
  assert.deepEqual(report.duplicateGroups, []);
});

test("titles compare without case, accents, articles or punctuation", () => {
  assert.equal(normalizeEventTitle("The Café & Bar!"), "cafe and bar");
});
