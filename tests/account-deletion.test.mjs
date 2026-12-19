import test from "node:test";
import assert from "node:assert/strict";

const { deleteAccount, isDeleteConfirmed, removeUserFromCollaboration, OUTING_PAGE_SIZE } = await import(
  new URL("../lib/profile/account-deletion.ts", import.meta.url).href
);

const ME = "user-me";
const NOW = new Date("2026-12-12T12:00:00Z");

// A fake database that records every call, can fail on a chosen step, and
// serves shared group outings in pages.
function fakeStore({ avatars = [], outings = [], failOn = null } = {}) {
  const calls = [];
  const record = async (name, ...args) => {
    calls.push([name, ...args]);
    if (failOn === name) throw new Error(`${name} failed`);
  };
  return {
    calls,
    names: () => calls.map((call) => call[0]),
    store: {
      listAvatarPaths: async (userId) => { await record("listAvatarPaths", userId); return avatars; },
      removeAvatarPaths: (paths) => record("removeAvatarPaths", paths),
      listSharedGroupOutings: async (offset, limit) => {
        await record("listSharedGroupOutings", offset, limit);
        return outings.slice(offset, offset + limit);
      },
      updateOutingPlan: (id, plan) => record("updateOutingPlan", id, plan),
      deleteOwnedOutings: (userId) => record("deleteOwnedOutings", userId),
      scrubSubmittedContactDetails: (userId, email) => record("scrubSubmittedContactDetails", userId, email),
      markNewsletterUnsubscribed: (email, nowIso) => record("markNewsletterUnsubscribed", email, nowIso),
      unsubscribeEmailContact: (email) => record("unsubscribeEmailContact", email),
      deleteAuthUser: (userId) => record("deleteAuthUser", userId)
    }
  };
}

function groupOuting(id, ownerId, members) {
  return {
    id,
    owner_id: ownerId,
    generated_plan: {
      title: "Night out",
      collaboration: {
        members: members.map((userId) => ({ userId, name: userId })),
        votes: members.map((userId) => ({ userId, stop: 1 })),
        vibes: [{ userId: ME, vibe: "chill" }],
        shareCode: "abc"
      }
    }
  };
}

test("only the exact word DELETE confirms", () => {
  assert.equal(isDeleteConfirmed({ confirmation: "DELETE" }), true);
  for (const body of [{ confirmation: "delete" }, { confirmation: " DELETE" }, {}, null, "DELETE", ["DELETE"]]) {
    assert.equal(isDeleteConfirmed(body), false, JSON.stringify(body));
  }
});

test("full deletion runs every step, sign-in account last", async () => {
  const fake = fakeStore({ avatars: [`${ME}/a.png`] });
  await deleteAccount(fake.store, { id: ME, email: "  Me@Example.COM " }, NOW);

  assert.deepEqual(fake.names(), [
    "listAvatarPaths",
    "removeAvatarPaths",
    "listSharedGroupOutings",
    "deleteOwnedOutings",
    "scrubSubmittedContactDetails",
    "markNewsletterUnsubscribed",
    "unsubscribeEmailContact",
    "deleteAuthUser"
  ]);
  assert.deepEqual(fake.calls[1], ["removeAvatarPaths", [`${ME}/a.png`]]);
  assert.deepEqual(fake.calls[4], ["scrubSubmittedContactDetails", ME, "me@example.com"]);
  assert.deepEqual(fake.calls[5], ["markNewsletterUnsubscribed", "me@example.com", NOW.toISOString()]);
  assert.deepEqual(fake.calls.at(-1), ["deleteAuthUser", ME]);
});

test("no avatar and no email: those steps are skipped", async () => {
  const fake = fakeStore();
  await deleteAccount(fake.store, { id: ME, email: null }, NOW);
  assert.deepEqual(fake.calls[3], ["scrubSubmittedContactDetails", ME, null]);
  assert.deepEqual(fake.names(), ["listAvatarPaths", "listSharedGroupOutings", "deleteOwnedOutings", "scrubSubmittedContactDetails", "deleteAuthUser"]);
});

test("a failed step stops before the sign-in account is deleted", async () => {
  for (const failOn of ["listAvatarPaths", "removeAvatarPaths", "listSharedGroupOutings", "updateOutingPlan", "deleteOwnedOutings", "scrubSubmittedContactDetails", "markNewsletterUnsubscribed"]) {
    const fake = fakeStore({ avatars: ["x"], outings: [groupOuting("o1", "friend", [ME])], failOn });
    await assert.rejects(deleteAccount(fake.store, { id: ME, email: "me@example.com" }, NOW), new RegExp(failOn));
    assert.ok(!fake.names().includes("deleteAuthUser"), failOn);
  }
});

test("removes the person from friends' group outings, nobody else", async () => {
  const fake = fakeStore({
    outings: [
      groupOuting("theirs", "friend", [ME, "friend"]),
      groupOuting("mine", ME, [ME, "friend"]),
      groupOuting("not-in-it", "friend", ["friend", "other"])
    ]
  });
  await deleteAccount(fake.store, { id: ME }, NOW);

  const updates = fake.calls.filter((call) => call[0] === "updateOutingPlan");
  assert.equal(updates.length, 2); // "theirs" and "not-in-it" (their vibe list had ME)
  const [, id, plan] = updates[0];
  assert.equal(id, "theirs");
  assert.deepEqual(plan.collaboration.members, [{ userId: "friend", name: "friend" }]);
  assert.deepEqual(plan.collaboration.votes, [{ userId: "friend", stop: 1 }]);
  assert.deepEqual(plan.collaboration.vibes, []);
  assert.equal(plan.collaboration.shareCode, "abc");
  assert.equal(plan.title, "Night out");
  assert.ok(!updates.some((call) => call[1] === "mine")); // own outings are deleted, not edited
});

test("checks every page of group outings, not just the first", async () => {
  const outings = Array.from({ length: OUTING_PAGE_SIZE + 3 }, (_, i) => groupOuting(`o${i}`, "friend", ["friend"]));
  outings.at(-1).generated_plan.collaboration.members.push({ userId: ME });
  outings.forEach((o) => { o.generated_plan.collaboration.vibes = []; });

  const fake = fakeStore({ outings });
  await deleteAccount(fake.store, { id: ME }, NOW);

  assert.equal(fake.calls.filter((call) => call[0] === "listSharedGroupOutings").length, 2);
  const updates = fake.calls.filter((call) => call[0] === "updateOutingPlan");
  assert.deepEqual(updates.map((call) => call[1]), [`o${OUTING_PAGE_SIZE + 2}`]);
});

test("odd plan shapes are left alone", () => {
  assert.equal(removeUserFromCollaboration(null, ME), null);
  assert.equal(removeUserFromCollaboration({ title: "solo" }, ME), null);
  assert.equal(removeUserFromCollaboration({ collaboration: { members: "nope" } }, ME), null);
  assert.equal(removeUserFromCollaboration({ collaboration: { members: [null, 5, { userId: "x" }] } }, ME), null);
  const plan = removeUserFromCollaboration({ collaboration: { members: [null, { userId: ME }] } }, ME);
  assert.deepEqual(plan.collaboration, { members: [null], votes: [], vibes: [] });
});

test("email match pattern escapes wildcards and skips '*'", async () => {
  const { exactEmailPattern } = await import(new URL("../lib/profile/account-deletion.ts", import.meta.url).href);
  assert.equal(exactEmailPattern("me@example.com"), "me@example.com");
  assert.equal(exactEmailPattern("first_last%1@example.com"), "first\\_last\\%1@example.com");
  assert.equal(exactEmailPattern("a*b@example.com"), null);
  assert.equal(exactEmailPattern(""), null);
});
