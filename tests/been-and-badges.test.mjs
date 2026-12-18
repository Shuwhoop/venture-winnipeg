import assert from "node:assert/strict";
import test from "node:test";

import {
  beenEntries,
  filterBeenEntries,
  nextToRate,
  reactionFromRating,
  reactionLabel
} from "../lib/been-list.ts";
import {
  computeBadges,
  newlyEarned,
  nextBadges
} from "../lib/badges.ts";

const AREAS = ["Downtown", "The Forks", "Exchange District"];

let counter = 0;
const visit = ({
  key,
  area = "Downtown",
  placeType = "restaurant",
  type = "restaurant",
  at = "2026-12-01T20:00:00Z",
  rating = null
}) => ({
  visitId: `v${counter++}`,
  listingKey: key,
  listingType: type,
  listingSnapshot: { name: key, neighbourhood: area, placeType },
  visitedAt: at,
  personalRating: rating
});

const byId = (badges, id) => badges.find((badge) => badge.id === id);

test("reactions map to and from the 1-5 rating", () => {
  assert.equal(reactionFromRating(5), "loved");
  assert.equal(reactionFromRating(4), "loved");
  assert.equal(reactionFromRating(3), "fine");
  assert.equal(reactionFromRating(1), "skip");
  assert.equal(reactionFromRating(null), null);
  assert.equal(reactionLabel("skip"), "Not for me");
  assert.equal(reactionLabel(null), null);
});

test("been entries: one per listing, newest first, count and newest reaction", () => {
  const entries = beenEntries([
    visit({ key: "a", at: "2026-11-01T20:00:00Z", rating: 1 }),
    visit({ key: "b", at: "2026-11-15T20:00:00Z" }),
    visit({ key: "a", at: "2026-12-01T20:00:00Z" })
  ]);

  assert.deepEqual(
    entries.map((entry) => [entry.latest.listingKey, entry.count, entry.reaction]),
    [["a", 2, "skip"], ["b", 1, null]]
  );
  assert.deepEqual(
    filterBeenEntries(entries, "unrated").map((entry) => entry.latest.listingKey),
    ["b"]
  );
  assert.equal(filterBeenEntries(entries, "loved").length, 0);
});

test("badges count distinct places, not repeat visits", () => {
  const visits = [1, 2, 3, 4, 5].map(() =>
    visit({ key: "same-cafe", placeType: "cafe" })
  );
  const badges = computeBadges(visits, AREAS);

  assert.equal(byId(badges, "first-stop").earned, true);
  assert.equal(byId(badges, "coffee-crawl").current, 1);
  assert.equal(byId(badges, "coffee-crawl").earned, false);
});

test("area badges: regulars, hoppers, and areas outside the list ignored", () => {
  const visits = [
    visit({ key: "a", area: "Exchange District" }),
    visit({ key: "b", area: "exchange district" }),
    visit({ key: "c", area: "Exchange District" }),
    visit({ key: "d", area: "The Forks" }),
    visit({ key: "e", area: "Downtown" }),
    visit({ key: "f", area: "Transcona" })
  ];
  const badges = computeBadges(visits, AREAS);

  assert.equal(byId(badges, "area-exchange-district").earned, true);
  assert.equal(byId(badges, "area-the-forks").current, 1);
  assert.equal(byId(badges, "area-hopper").earned, true);
  assert.equal(byId(badges, "city-explorer").current, 3);
  assert.equal(byId(badges, "all-of-winnipeg").target, 12);
});

test("kind badges use place types and events", () => {
  const visits = [
    ...["a", "b", "c", "d", "e"].map((key) => visit({ key, placeType: "brewery" })),
    ...["x", "y"].map((key) => visit({ key: `event-${key}`, type: "event", placeType: undefined }))
  ];
  const badges = computeBadges(visits, AREAS);

  assert.equal(byId(badges, "night-owl").earned, true);
  assert.equal(byId(badges, "front-row").current, 2);
});

test("next badges prefer started ones; newly earned spots the difference", () => {
  const before = computeBadges([], AREAS);
  const after = computeBadges([visit({ key: "a", placeType: "cafe", rating: 5 })], AREAS);

  assert.deepEqual(newlyEarned(before, after).map((badge) => badge.id), ["first-stop"]);
  assert.equal(nextBadges(after, 1)[0].current > 0, true);
  assert.equal(nextBadges(after).some((badge) => badge.earned), false);
});

test("next to rate: newest unrated first, skipped ones left out", () => {
  const entries = beenEntries([
    visit({ key: "old", at: "2026-10-01T20:00:00Z" }),
    visit({ key: "rated", at: "2026-12-05T20:00:00Z", rating: 5 }),
    visit({ key: "new", at: "2026-12-01T20:00:00Z" })
  ]);

  const first = nextToRate(entries);
  assert.equal(first.next.latest.listingKey, "new");
  assert.equal(first.remaining, 2);

  const afterSkip = nextToRate(entries, ["new"]);
  assert.equal(afterSkip.next.latest.listingKey, "old");
  assert.equal(afterSkip.remaining, 1);

  assert.deepEqual(nextToRate(entries, ["new", "old"]), { next: null, remaining: 0 });
});
