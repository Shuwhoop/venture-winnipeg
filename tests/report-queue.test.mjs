import assert from "node:assert/strict";
import test from "node:test";

import {
  countByListing,
  readReportTab,
  reportReason,
  timeAgo
} from "../lib/admin/report-queue.ts";

test("old status links land on the matching tab", () => {
  assert.equal(readReportTab(undefined), "todo");
  assert.equal(readReportTab("open"), "todo");
  assert.equal(readReportTab("investigating"), "todo");
  assert.equal(readReportTab("resolved"), "fixed");
  assert.equal(readReportTab("rejected"), "dismissed");
  assert.equal(readReportTab("all"), "all");
  assert.equal(readReportTab("nonsense"), "todo");
});

test("reasons read as plain words with a next step", () => {
  assert.equal(reportReason("incorrect_hours").label, "Wrong hours");
  assert.match(reportReason("incorrect_hours").check, /hours sheet/);
  assert.equal(reportReason("something_new").label, "Something new");
});

test("time reads like a person would say it", () => {
  const now = new Date("2026-12-13T12:00:00Z");
  assert.equal(timeAgo("2026-12-13T11:59:50Z", now), "just now");
  assert.equal(timeAgo("2026-12-13T11:15:00Z", now), "45 min ago");
  assert.equal(timeAgo("2026-12-13T07:00:00Z", now), "5 h ago");
  assert.equal(timeAgo("2026-12-12T10:00:00Z", now), "yesterday");
  assert.equal(timeAgo("2026-12-03T12:00:00Z", now), "10 days ago");
});

test("repeat reports on one listing are counted", () => {
  const counts = countByListing([
    { entityType: "place", entityId: "a" },
    { entityType: "place", entityId: "a" },
    { entityType: "event", entityId: "a" }
  ]);
  assert.equal(counts.get("place:a"), 2);
  assert.equal(counts.get("event:a"), 1);
});
