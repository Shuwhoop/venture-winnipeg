import test from "node:test";
import assert from "node:assert/strict";

const { clusterScreenPoints } = await import(
  new URL("../lib/map-clusters.ts", import.meta.url).href
);

const p = (key, x, y) => ({ key, x, y });

test("groups pins that would overlap and leaves far pins alone", () => {
  const clusters = clusterScreenPoints(
    [p("a", 100, 100), p("b", 110, 105), p("c", 300, 300), p("d", 95, 120)],
    30
  );

  assert.deepEqual(
    clusters.map((cluster) => cluster.keys),
    [["a", "b", "d"], ["c"]]
  );
  assert.equal(clusters[1].x, 300);
});

test("the selected pin is never hidden in a group", () => {
  const clusters = clusterScreenPoints(
    [p("a", 100, 100), p("b", 105, 100), p("c", 108, 100)],
    30,
    "b"
  );

  assert.deepEqual(
    clusters.map((cluster) => cluster.keys),
    [["a", "c"], ["b"]]
  );
});

test("radius 0 turns grouping off", () => {
  const clusters = clusterScreenPoints([p("a", 1, 1), p("b", 1, 1)], 0);
  assert.equal(clusters.length, 2);
});
