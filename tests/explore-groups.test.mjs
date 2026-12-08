import test from "node:test";
import assert from "node:assert/strict";

const { groupExploreListings } = await import(
  new URL("../lib/explore-groups.ts", import.meta.url).href
);

const item = (id, type, isOpenNow) => ({ id, type, isOpenNow });

test("groups events, open places, then the rest, keeping order", () => {
  const groups = groupExploreListings([
    item("a", "place", false),
    item("b", "event", null),
    item("c", "place", true),
    item("d", "place", null),
    item("e", "event", null),
    item("f", "place", true)
  ]);

  assert.deepEqual(
    groups.map((group) => [group.key, group.listings.map((l) => l.id)]),
    [
      ["events", ["b", "e"]],
      ["open", ["c", "f"]],
      ["more", ["a", "d"]]
    ]
  );
  assert.equal(groups[2].title, "More places");
});

test("drops empty groups and names a lone group Places", () => {
  const groups = groupExploreListings([item("a", "place", null)]);
  assert.equal(groups.length, 1);
  assert.equal(groups[0].title, "Places");
  assert.deepEqual(groupExploreListings([]), []);
});
