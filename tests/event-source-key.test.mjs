import test from "node:test";
import assert from "node:assert/strict";

const { eventSourceKey } = await import(
  new URL("../lib/admin/event-source-key.ts", import.meta.url).href
);
const { buildEventSlug } = await import(
  new URL("../lib/admin/listing-form.ts", import.meta.url).href
);

const page = "https://rwb.org/performance/nutcracker-2026";

test("repeat performances on one page get different keys", () => {
  assert.notEqual(
    eventSourceKey(page, "2026-12-19T13:00:00-05:00"),
    eventSourceKey(page, "2026-12-19T18:30:00-05:00")
  );
});

test("the same page and moment match however the time is written", () => {
  assert.equal(
    eventSourceKey(page, "2026-12-19T18:30:00-05:00"),
    eventSourceKey(page, "2026-12-19T23:30:00.000Z")
  );
});

test("missing source or invalid time gives no key", () => {
  assert.equal(eventSourceKey(null, "2026-12-19T18:30:00-05:00"), null);
  assert.equal(eventSourceKey(page, ""), null);
  assert.equal(eventSourceKey(page, "not a date"), null);
  assert.equal(eventSourceKey(page, undefined), null);
});

test("event slugs include the start time", () => {
  assert.equal(buildEventSlug("Nutcracker", "2026-12-19", "13:00"), "nutcracker-2026-12-19-1300");
  assert.equal(buildEventSlug("Nutcracker", "2026-12-19", "18:30"), "nutcracker-2026-12-19-1830");
  assert.equal(buildEventSlug("Café & Jazz", "2026-12-19", ""), "cafe-and-jazz-2026-12-19");
});
