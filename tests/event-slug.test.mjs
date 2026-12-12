import assert from "node:assert/strict";
import test from "node:test";

import { buildCsvEventSlug, eventSlugSuffix } from "../lib/admin/event-slug.ts";
import { buildEventSlug } from "../lib/admin/listing-form.ts";

test("adds the Winnipeg date and start time", () => {
  assert.equal(
    buildCsvEventSlug("nutcracker", "2026-12-19T18:30:00-05:00"),
    "nutcracker-2026-12-19-1830"
  );
});

test("uses Winnipeg time, not UTC, near midnight", () => {
  // 03:30 UTC on Dec 20 is 10:30 pm on Dec 19 in Winnipeg.
  assert.equal(eventSlugSuffix("2026-12-20T03:30:00.000Z"), "2026-12-19-2230");
});

test("repeat shows get different slugs", () => {
  const matinee = buildCsvEventSlug("nutcracker", "2026-12-20T13:00:00-05:00");
  const evening = buildCsvEventSlug("nutcracker", "2026-12-20T19:00:00-05:00");
  assert.notEqual(matinee, evening);
});

test("matches the slug the form builds", () => {
  assert.equal(
    buildCsvEventSlug("nutcracker", "2026-12-19T18:30:00-05:00"),
    buildEventSlug("Nutcracker", "2026-12-19", "18:30")
  );
});

test("keeps the title slug when there is no usable start time", () => {
  assert.equal(buildCsvEventSlug("nutcracker", null), "nutcracker");
  assert.equal(buildCsvEventSlug("nutcracker", "not a date"), "nutcracker");
});

test("an empty title stays empty so it's still reported", () => {
  assert.equal(buildCsvEventSlug("", "2026-12-19T18:30:00-05:00"), "");
});

test("long titles are trimmed to fit 120 characters with the time kept", () => {
  const slug = buildCsvEventSlug("a".repeat(130), "2026-12-19T18:30:00-05:00");
  assert.equal(slug.length, 120);
  assert.ok(slug.endsWith("-2026-12-19-1830"));
});
