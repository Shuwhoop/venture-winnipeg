import assert from "node:assert/strict";
import test from "node:test";

import {
  describeAction,
  describeChanges,
  formatActivityValue,
  normalizeActivityFilter
} from "../lib/admin/activity-log.ts";

test("known actions get plain labels, unknown ones are readable", () => {
  assert.equal(describeAction("admin_listing_hide"), "Hidden");
  assert.equal(describeAction("admin_listing_verify_publish"), "Verified and published");
  assert.equal(describeAction("some_new_action"), "Some new action");
  assert.equal(describeAction(""), "Change");
});

test("only changed fields are listed, with before and after", () => {
  const result = describeChanges(
    { status: "draft", name: "Café", neighbourhood: null },
    { status: "published", name: "Café", neighbourhood: "Exchange District" }
  );
  assert.deepEqual(result.lines, [
    "status: draft → published",
    "neighbourhood: empty → Exchange District"
  ]);
  assert.equal(result.more, 0);
});

test("fields with no earlier value show the new value only; bookkeeping is hidden", () => {
  const result = describeChanges(null, {
    status: "draft",
    adminEmail: "someone@example.com",
    batchId: "abc",
    verificationStatus: "unverified"
  });
  assert.deepEqual(result.lines, ["status: draft", "verification status: unverified"]);
});

test("long change lists are cut short with a count", () => {
  const after = Object.fromEntries(
    Array.from({ length: 9 }, (_, index) => [`field_${index}`, index])
  );
  const result = describeChanges({}, after);
  assert.equal(result.lines.length, 6);
  assert.equal(result.more, 3);
});

test("values are shortened and objects summarised", () => {
  assert.equal(formatActivityValue(""), "empty");
  assert.equal(formatActivityValue(["a", "b"]), "2 items");
  assert.equal(formatActivityValue({ monday: {} }), "updated");
  assert.equal(formatActivityValue(true), "true");
  assert.ok(formatActivityValue("x".repeat(200)).length <= 60);
});

test("unknown filters fall back to everything", () => {
  assert.equal(normalizeActivityFilter("event"), "event");
  assert.equal(normalizeActivityFilter("import"), "import");
  assert.equal(normalizeActivityFilter("drop table"), "all");
  assert.equal(normalizeActivityFilter(undefined), "all");
});
