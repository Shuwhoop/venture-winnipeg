import assert from "node:assert/strict";
import test from "node:test";

import {
  describeAction,
  describeChanges,
  formatActivityValue,
  normalizeActivityFilter,
  planUndo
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

const hide = {
  action: "admin_listing_hide",
  entityType: "place",
  previousValue: { status: "published" },
  newValue: { status: "archived" }
};

test("undo puts back the earlier status while nothing changed since", () => {
  const plan = planUndo(hide, { status: "archived", verification_status: "unverified" });
  assert.deepEqual(plan, {
    ok: true,
    update: { status: "published" },
    before: { status: "archived" }
  });
});

test("undo refuses when the listing changed after that entry", () => {
  const plan = planUndo(hide, { status: "draft", verification_status: "unverified" });
  assert.equal(plan.ok, false);
  assert.match(plan.reason, /changed since/);
});

test("undo refuses edits, imports, other entity types and missing listings", () => {
  assert.equal(planUndo({ ...hide, action: "admin_listing_update" }, { status: "archived", verification_status: "x" }).ok, false);
  assert.equal(planUndo({ ...hide, action: "inventory_import_created" }, { status: "archived", verification_status: "x" }).ok, false);
  assert.equal(planUndo({ ...hide, entityType: "import_batch" }, { status: "archived", verification_status: "x" }).ok, false);
  assert.equal(planUndo(hide, null).ok, false);
});

test("verify and publish undoes both status and verification, ignoring other fields", () => {
  const plan = planUndo(
    {
      action: "admin_listing_verify_publish",
      entityType: "event",
      previousValue: { status: "draft", verification_status: "unverified" },
      newValue: {
        status: "published",
        verification_status: "official_source",
        published_at: "2026-12-12T10:00:00Z",
        source_checked_at: "2026-12-12T10:00:00Z"
      }
    },
    { status: "published", verification_status: "official_source", eventOver: false }
  );
  assert.deepEqual(plan.ok && plan.update, {
    status: "draft",
    verification_status: "unverified"
  });
});

test("undo will not republish an event that is over", () => {
  const plan = planUndo(
    { ...hide, entityType: "event" },
    { status: "archived", verification_status: "unverified", eventOver: true }
  );
  assert.equal(plan.ok, false);
  assert.match(plan.reason, /over/);
});

test("area changes can be undone, back to empty too", () => {
  const plan = planUndo(
    {
      action: "admin_listing_set_area",
      entityType: "place",
      previousValue: { neighbourhood: null },
      newValue: { neighbourhood: "Osborne Village" }
    },
    { status: "published", verification_status: "unverified", neighbourhood: "Osborne Village" }
  );
  assert.deepEqual(plan.ok && plan.update, { neighbourhood: null });
});

test("an undo can itself be undone", () => {
  const plan = planUndo(
    {
      action: "admin_listing_undo",
      entityType: "place",
      previousValue: { status: "archived" },
      newValue: { status: "published", undoneEntryId: 12 }
    },
    { status: "published", verification_status: "unverified" }
  );
  assert.deepEqual(plan.ok && plan.update, { status: "archived" });
});

test("opening hours loads can be undone, ignoring key order", () => {
  const hours = { monday: { open: "09:00", close: "17:00" }, tuesday: { closed: true } };
  const plan = planUndo(
    {
      action: "admin_listing_hours_load",
      entityType: "place",
      previousValue: { weekly_hours: {} },
      newValue: { weekly_hours: hours }
    },
    {
      status: "published",
      verification_status: "unverified",
      weekly_hours: { tuesday: { closed: true }, monday: { close: "17:00", open: "09:00" } }
    }
  );
  assert.deepEqual(plan.ok && plan.update, { weekly_hours: {} });
});

test("hours changed after the load are not undone", () => {
  const plan = planUndo(
    {
      action: "admin_listing_hours_load",
      entityType: "place",
      previousValue: { weekly_hours: {} },
      newValue: { weekly_hours: { monday: { closed: true } } }
    },
    { status: "published", verification_status: "unverified", weekly_hours: { monday: { open: "10:00", close: "16:00" } } }
  );
  assert.equal(plan.ok, false);
});

test("empty hours read as empty in change lines", () => {
  assert.deepEqual(
    describeChanges({ weekly_hours: {} }, { weekly_hours: { monday: { closed: true } } }).lines,
    ["weekly hours: empty → updated"]
  );
});
