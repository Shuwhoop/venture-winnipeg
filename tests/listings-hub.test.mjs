import assert from "node:assert/strict";
import test from "node:test";

import {
  DEFAULT_HUB_FILTERS,
  countHubTabs,
  getHubChecks,
  matchesHubFilters,
  sortHubRecords
} from "../lib/admin/listings-hub.ts";

function record(overrides = {}) {
  return {
    key: "place:1",
    entityType: "place",
    id: "1",
    slug: "cafe",
    name: "Little Cafe",
    category: "cafe",
    status: "draft",
    neighbourhood: "Osborne Village",
    primarySourceUrl: "https://example.com",
    issues: [],
    imageUrl: "https://example.com/a.jpg",
    startAt: null,
    locationLabel: "1 Osborne St",
    ...overrides
  };
}

const issue = (code) => ({ code, label: code, severity: "high" });

test("checks: places need hours, events need a ticket link", () => {
  const place = getHubChecks(record({ issues: [issue("missing-hours")] }));
  assert.deepEqual(
    place.map((check) => check.key),
    ["photo", "area", "pin", "source", "hours", "verified"]
  );
  assert.equal(place.find((check) => check.key === "hours").done, false);

  const event = getHubChecks(
    record({ entityType: "event", imageUrl: null, issues: [issue("missing-ticket-link")] })
  );
  assert.equal(event[4].key, "link");
  assert.equal(event[4].done, false);
  assert.equal(event[0].done, false);
});

test("tabs: needs fixing is published with a missing check", () => {
  const records = [
    record({ id: "a", status: "draft" }),
    record({ id: "b", status: "published" }),
    record({ id: "c", status: "published", imageUrl: null }),
    record({ id: "d", status: "archived" })
  ];
  assert.deepEqual(countHubTabs(records), {
    drafts: 1,
    fix: 1,
    published: 2,
    hidden: 1,
    all: 4
  });
});

test("filters: type, area, missing, dates and search", () => {
  const base = { ...DEFAULT_HUB_FILTERS, tab: "all" };
  const pastEvent = record({
    entityType: "event",
    startAt: "2026-01-01T19:00:00-05:00",
    issues: [issue("past-event")]
  });

  assert.equal(matchesHubFilters(pastEvent, base), false);
  assert.equal(matchesHubFilters(pastEvent, { ...base, dates: "past" }), true);
  assert.equal(matchesHubFilters(record(), { ...base, type: "event" }), false);
  assert.equal(matchesHubFilters(record(), { ...base, area: "Downtown" }), false);
  assert.equal(
    matchesHubFilters(record({ neighbourhood: null }), { ...base, area: "none" }),
    true
  );
  assert.equal(
    matchesHubFilters(record({ imageUrl: null }), { ...base, missing: "photo" }),
    true
  );
  assert.equal(matchesHubFilters(record(), { ...base, missing: "photo" }), false);
  assert.equal(matchesHubFilters(record(), { ...base, search: "osborne cafe" }), true);
  assert.equal(matchesHubFilters(record(), { ...base, search: "pizza" }), false);
});

test("sort: dated listings first by date, then by name", () => {
  const sorted = sortHubRecords([
    record({ id: "z", name: "Zed" }),
    record({ id: "late", startAt: "2026-12-20T19:00:00-05:00" }),
    record({ id: "a", name: "Abe" }),
    record({ id: "early", startAt: "2026-12-18T19:00:00-05:00" })
  ]);
  assert.deepEqual(sorted.map((item) => item.id), ["early", "late", "a", "z"]);
});
