import test from "node:test";
import assert from "node:assert/strict";

const { buildReviewQueue, planReview } = await import(
  new URL("../lib/admin/listing-review.ts", import.meta.url).href
);

const now = new Date("2026-12-12T12:00:00-05:00");

function record(overrides = {}) {
  return {
    key: "place:1",
    entityType: "place",
    id: "1",
    name: "Little Table",
    status: "published",
    verificationStatus: "unverified",
    issues: [],
    ...overrides
  };
}

function facts(overrides = {}) {
  return {
    entityType: "place",
    status: "draft",
    verificationStatus: "unverified",
    hasSource: true,
    hasLocation: true,
    closed: false,
    ended: false,
    ...overrides
  };
}

test("queue: unverified or unpublished listings, live ones first, then by name", () => {
  const queue = buildReviewQueue([
    record({ key: "a", name: "Zed Draft", status: "draft", verificationStatus: "verified_venture" }),
    record({ key: "b", name: "Bee Live" }),
    record({ key: "c", name: "Done", verificationStatus: "official_source" }),
    record({ key: "d", name: "Ant Draft", status: "draft" }),
    record({ key: "e", name: "Aardvark Live" })
  ]);
  assert.deepEqual(queue.map((item) => item.key), ["e", "b", "d", "a"]);
});

test("queue leaves out hidden, closed and finished listings", () => {
  const queue = buildReviewQueue([
    record({ key: "hidden", status: "archived" }),
    record({ key: "closed", issues: [{ code: "closed-place" }] }),
    record({ key: "past", entityType: "event", issues: [{ code: "past-event" }] }),
    record({ key: "expired", entityType: "event", issues: [{ code: "expired-event" }] }),
    record({ key: "keep" })
  ]);
  assert.deepEqual(queue.map((item) => item.key), ["keep"]);
});

test("verify marks it verified and checked now, without publishing", () => {
  const plan = planReview(facts(), "verify", now);
  assert.equal(plan.ok, true);
  assert.deepEqual(plan.update, {
    verification_status: "verified_venture",
    source_checked_at: now.toISOString()
  });
});

test("verify keeps a stronger trusted status (official source)", () => {
  const plan = planReview(facts({ verificationStatus: "official_source" }), "verify", now);
  assert.equal(plan.update.verification_status, "official_source");
});

test("verify & publish publishes a draft and stamps published_at", () => {
  const plan = planReview(facts(), "verify-publish", now);
  assert.equal(plan.ok, true);
  assert.equal(plan.update.status, "published");
  assert.equal(plan.update.published_at, now.toISOString());
});

test("verify & publish on a live listing doesn't reset published_at", () => {
  const plan = planReview(facts({ status: "published" }), "verify-publish", now);
  assert.equal(plan.ok, true);
  assert.equal("published_at" in plan.update, false);
  assert.equal("status" in plan.update, false);
});

test("nothing to check without a source link", () => {
  for (const action of ["verify", "verify-publish"]) {
    const plan = planReview(facts({ hasSource: false }), action, now);
    assert.equal(plan.ok, false);
    assert.match(plan.error, /source link/);
  }
});

test("won't publish closed places, finished events, or listings with no location", () => {
  assert.match(planReview(facts({ closed: true }), "verify-publish", now).error, /closed/);
  assert.match(
    planReview(facts({ entityType: "event", ended: true }), "verify-publish", now).error,
    /already over/
  );
  assert.match(planReview(facts({ hasLocation: false }), "verify-publish", now).error, /map location/);
  assert.match(
    planReview(facts({ entityType: "event", hasLocation: false }), "verify-publish", now).error,
    /venue/
  );
  // Verify only still works for those.
  assert.equal(planReview(facts({ hasLocation: false }), "verify", now).ok, true);
});

test("hidden listings can't be changed here", () => {
  const plan = planReview(facts({ status: "archived" }), "verify-publish", now);
  assert.equal(plan.ok, false);
  assert.match(plan.error, /hidden/);
});
