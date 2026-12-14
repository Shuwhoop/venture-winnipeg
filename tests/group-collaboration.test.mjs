import test from "node:test";
import assert from "node:assert/strict";

const {
  applyGroupAction,
  buildJoinProfile,
  ownAvatarPath,
  buildVibeContribution,
  parseCollaboration,
  validStopKeys,
  withoutCollaboration,
  MAX_GROUP_MEMBERS
} = await import(new URL("../lib/outings/group-collaboration.ts", import.meta.url).href);

const NOW = "2026-12-12T12:00:00.000Z";
const OWNER = "owner";
const FRIEND = "friend";
const STRANGER = "stranger";
const STOP_A = "event:e1:1";
const STOP_B = "restaurant:r1:2";

const member = (userId, role = "member") => ({
  userId, displayName: userId, avatarPath: null, role, rsvp: "going", joinedAt: "2026-12-01T00:00:00.000Z"
});
const vote = (userId, stopKey, choice = "love") => ({ userId, stopKey, choice, updatedAt: "2026-12-01T00:00:00.000Z" });
const vibe = (userId) => buildVibeContribution(userId, { interests: ["jazz"] }, NOW);

function group() {
  return {
    version: 2,
    members: [member(OWNER, "host"), member(FRIEND)],
    votes: [vote(OWNER, STOP_A), vote(FRIEND, STOP_A, "swap")],
    vibes: [vibe(OWNER), vibe(FRIEND)],
    lastBlendRemixAt: null
  };
}

function act(userId, body, extra = {}) {
  const collaboration = extra.collaboration ?? group();
  const before = JSON.stringify(collaboration);
  const result = applyGroupAction({
    userId,
    ownerId: OWNER,
    collaboration,
    body,
    stopKeys: new Set([STOP_A, STOP_B]),
    now: NOW,
    ...extra
  });
  assert.equal(JSON.stringify(collaboration), before, "input must not be changed");
  return result;
}

test("someone who hasn't joined can't change anything", () => {
  for (const body of [
    { action: "rsvp", rsvp: "maybe" },
    { action: "vote", stopKey: STOP_A, choice: "swap" },
    { action: "contribute-vibe" },
    { action: "remove-vibe" },
    { action: "remix" }
  ]) {
    const result = act(STRANGER, body, { vibe: vibe(STRANGER) });
    assert.equal(result.ok, false, body.action);
    assert.ok([403, 409].includes(result.status), body.action);
  }
});

test("joining: only the outing's creator becomes host, whatever the request says", () => {
  const stranger = act(STRANGER, { action: "join", role: "host", userId: OWNER }, {
    joinProfile: { displayName: "Sam", avatarPath: null }
  });
  assert.equal(stranger.ok, true);
  const joined = stranger.collaboration.members.find((m) => m.userId === STRANGER);
  assert.equal(joined.role, "member");
  assert.equal(joined.displayName, "Sam");
  // The owner's entry is untouched.
  assert.deepEqual(stranger.collaboration.members.find((m) => m.userId === OWNER), member(OWNER, "host"));

  const owner = act(OWNER, { action: "join" }, { collaboration: { ...group(), members: [] } });
  assert.equal(owner.collaboration.members[0].role, "host");

  const noOwner = applyGroupAction({
    userId: STRANGER, ownerId: null, collaboration: group(), body: { action: "join" },
    stopKeys: new Set(), now: NOW
  });
  assert.equal(noOwner.collaboration.members.at(-1).role, "member");
});

test("rejoining keeps the original join time and doesn't duplicate", () => {
  const result = act(FRIEND, { action: "join", rsvp: "maybe" });
  const friends = result.collaboration.members.filter((m) => m.userId === FRIEND);
  assert.equal(friends.length, 1);
  assert.equal(friends[0].joinedAt, "2026-12-01T00:00:00.000Z");
  assert.equal(friends[0].rsvp, "maybe");
});

test("a full group refuses new people but members can still rejoin", () => {
  const full = { ...group(), members: Array.from({ length: MAX_GROUP_MEMBERS }, (_, i) => member(i === 0 ? OWNER : `m${i}`, i === 0 ? "host" : "member")) };
  const newcomer = act(STRANGER, { action: "join" }, { collaboration: full });
  assert.equal(newcomer.ok, false);
  assert.equal(newcomer.status, 409);
  assert.equal(act("m5", { action: "join" }, { collaboration: full }).ok, true);
});

test("RSVP changes only your own", () => {
  const result = act(FRIEND, { action: "rsvp", rsvp: "not-going" });
  assert.equal(result.collaboration.members.find((m) => m.userId === FRIEND).rsvp, "not-going");
  assert.equal(result.collaboration.members.find((m) => m.userId === OWNER).rsvp, "going");
  assert.equal(act(FRIEND, { action: "rsvp", rsvp: "whatever" }).status, 400);
});

test("voting replaces only your own vote, and only on stops in the plan", () => {
  const result = act(FRIEND, { action: "vote", stopKey: STOP_A, choice: "love", userId: OWNER });
  const votes = result.collaboration.votes;
  assert.deepEqual(votes.find((v) => v.userId === OWNER), vote(OWNER, STOP_A));
  assert.deepEqual(votes.filter((v) => v.userId === FRIEND).map((v) => v.choice), ["love"]);
  assert.equal(act(FRIEND, { action: "vote", stopKey: "event:fake:9", choice: "love" }).status, 400);
  assert.equal(act(FRIEND, { action: "vote", stopKey: STOP_A, choice: "hate" }).status, 400);
});

test("vibes: you can add or remove only your own", () => {
  const added = act(FRIEND, { action: "contribute-vibe" }, { vibe: buildVibeContribution(FRIEND, { interests: ["food"] }, NOW) });
  assert.deepEqual(added.collaboration.vibes.find((v) => v.userId === FRIEND).interests, ["food"]);
  assert.deepEqual(added.collaboration.vibes.find((v) => v.userId === OWNER).interests, ["jazz"]);

  const forged = act(FRIEND, { action: "contribute-vibe" }, { vibe: vibe(OWNER) });
  assert.equal(forged.ok, false);

  const removed = act(FRIEND, { action: "remove-vibe" });
  assert.deepEqual(removed.collaboration.vibes.map((v) => v.userId), [OWNER]);
});

test("remix: only the outing's creator, as host, with 2+ vibes", () => {
  assert.deepEqual(act(OWNER, { action: "remix" }), { ok: true, kind: "remix" });
  assert.equal(act(FRIEND, { action: "remix" }).status, 403);

  // Someone marked host in the saved data who didn't create the outing.
  const fakeHost = { ...group(), members: [member(OWNER, "host"), member(FRIEND, "host")] };
  assert.equal(act(FRIEND, { action: "remix" }, { collaboration: fakeHost }).status, 403);

  // The creator, but not in the group.
  assert.equal(act(OWNER, { action: "remix" }, { collaboration: { ...group(), members: [member(FRIEND)] } }).status, 403);

  // No creator on record.
  const orphan = applyGroupAction({ userId: OWNER, ownerId: null, collaboration: group(), body: { action: "remix" }, stopKeys: new Set(), now: NOW });
  assert.equal(orphan.status, 403);

  assert.equal(act(OWNER, { action: "remix" }, { collaboration: { ...group(), vibes: [vibe(OWNER)] } }).status, 409);
});

test("leaving removes only your own entries; the host can't leave", () => {
  const result = act(FRIEND, { action: "leave" });
  const after = result.collaboration;
  assert.deepEqual(after.members.map((m) => m.userId), [OWNER]);
  assert.deepEqual(after.votes, [vote(OWNER, STOP_A)]);
  assert.deepEqual(after.vibes.map((v) => v.userId), [OWNER]);
  assert.equal(act(OWNER, { action: "leave" }).status, 409);
});

test("unknown actions are refused", () => {
  assert.equal(act(OWNER, { action: "delete-everyone" }).status, 400);
  assert.equal(act(OWNER, {}).status, 400);
});

test("saved data: votes and vibes from people not in the group are dropped", () => {
  const parsed = parseCollaboration({
    members: [member(OWNER, "host"), { userId: "x" }, null],
    votes: [vote(OWNER, STOP_A), vote(STRANGER, STOP_A), vote(OWNER, STOP_B, "bad")],
    vibes: [vibe(STRANGER), vibe(OWNER)]
  });
  assert.deepEqual(parsed.members.map((m) => m.userId), [OWNER]);
  assert.deepEqual(parsed.votes.map((v) => v.userId), [OWNER]);
  assert.deepEqual(parsed.vibes.map((v) => v.userId), [OWNER]);
  assert.deepEqual(parseCollaboration("junk").members, []);
});

test("stop keys come only from the plan's real stops", () => {
  const keys = validStopKeys({
    stops: [
      { order: 1, listing: { type: "event", id: "e1" } },
      { order: "2", listing: { type: "restaurant", id: "r1" } },
      { listing: null }
    ]
  });
  assert.deepEqual([...keys], [STOP_A]);
});

test("member name comes from the profile, else a default, never the email", () => {
  assert.deepEqual(buildJoinProfile({ display_name: "  Ama  ", avatar_path: "a/b.png" }, "x@y.z", "a"), { displayName: "Ama", avatarPath: "a/b.png" });
  assert.equal(buildJoinProfile(null, "kofi@example.com", "k").displayName, "Venture friend");
  assert.equal(buildJoinProfile({ display_name: "   " }, "kofi@example.com", "k").displayName, "Venture friend");
  assert.equal(buildJoinProfile(null, "kofi@example.com", "k", "Venture host").displayName, "Venture host");
});

test("a name signup copied from the email is not shown to the group", () => {
  assert.equal(buildJoinProfile({ display_name: "kofi.mensah" }, "Kofi.Mensah@example.com", "k").displayName, "Venture friend");
  assert.equal(buildJoinProfile({ display_name: "Guest" }, "kofi@example.com", "k").displayName, "Venture friend");
  assert.equal(buildJoinProfile({ display_name: "Kofi" }, "kofi.mensah@example.com", "k").displayName, "Kofi");
});

test("a joiner's photo path pointing at someone else's folder is dropped", () => {
  assert.equal(
    buildJoinProfile({ avatar_path: "victim/profile.webp" }, "x@y.z", "me").avatarPath,
    null
  );
});

test("ownAvatarPath keeps only paths in the person's own folder", () => {
  assert.equal(ownAvatarPath("me/profile.webp", "me"), "me/profile.webp");
  assert.equal(ownAvatarPath("someone/profile.webp", "me"), null);
  assert.equal(ownAvatarPath("me-not/profile.webp", "me"), null);
  assert.equal(ownAvatarPath("me/../someone/profile.webp", "me"), null);
  assert.equal(ownAvatarPath("me/" + "x".repeat(300), "me"), null);
  assert.equal(ownAvatarPath(null, "me"), null);
  assert.equal(ownAvatarPath("me/profile.webp", ""), null);
});

test("shared page plan drops members, votes and private vibes", () => {
  const plan = {
    planId: "p1",
    title: "Friday night",
    stops: [{ order: 1 }],
    collaboration: {
      version: 2,
      members: [{ userId: OWNER, displayName: "Host" }],
      votes: [{ userId: FRIEND, stopKey: STOP_A, choice: "love" }],
      vibes: [{ userId: FRIEND, dietaryNeeds: ["celiac"], accessibilityNeeds: ["step-free"] }]
    }
  };

  const shown = withoutCollaboration(plan);

  assert.equal("collaboration" in shown, false);
  assert.equal(shown.title, "Friday night");
  assert.deepEqual(shown.stops, [{ order: 1 }]);
  assert.doesNotMatch(JSON.stringify(shown), /celiac|step-free|owner|friend/);
  assert.ok(plan.collaboration, "the saved plan itself is not changed");
});

test("shared page plan without a group part is passed through", () => {
  const solo = { planId: "p2", title: "Solo", stops: [] };
  assert.equal(withoutCollaboration(solo), solo);
  assert.equal(withoutCollaboration(null), null);
});
