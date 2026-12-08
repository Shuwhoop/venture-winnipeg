import test from "node:test";
import assert from "node:assert/strict";

import {
  VENTURE_MAP_COLOURS as C,
  applyVentureMapPalette,
  getVentureMapStyleChanges
} from "../lib/venture-map-palette.ts";

const layers = [
  { id: "background", type: "background" },
  { id: "water", type: "fill", "source-layer": "water" },
  { id: "park", type: "fill", "source-layer": "park" },
  { id: "building", type: "fill", "source-layer": "building" },
  { id: "highway_major_casing", type: "line", "source-layer": "transportation" },
  { id: "highway_major", type: "line", "source-layer": "transportation" },
  { id: "railway", type: "line", "source-layer": "transportation" },
  { id: "poi_label", type: "symbol", "source-layer": "poi" },
  { id: "place_city", type: "symbol", "source-layer": "place" },
  { id: "hillshade", type: "hillshade" }
];

function find(changes, layerId, property) {
  return changes.find(
    (change) => change.layerId === layerId && change.property === property
  );
}

test("recolours land, water, parks and roads", () => {
  const changes = getVentureMapStyleChanges(layers);
  assert.equal(find(changes, "background", "background-color").value, C.land);
  assert.equal(find(changes, "water", "fill-color").value, C.water);
  assert.equal(find(changes, "park", "fill-color").value, C.park);
  assert.equal(find(changes, "highway_major", "line-color").value, C.road);
  assert.equal(
    find(changes, "highway_major_casing", "line-color").value,
    C.roadCasing
  );
  assert.equal(find(changes, "place_city", "text-color").value, C.label);
});

test("hides other businesses' icons and leaves rail and unknown layers alone", () => {
  const changes = getVentureMapStyleChanges(layers);
  assert.ok(
    changes.some((c) => c.kind === "hide" && c.layerId === "poi_label")
  );
  assert.equal(changes.some((c) => c.layerId === "railway"), false);
  assert.equal(changes.some((c) => c.layerId === "hillshade"), false);
});

test("a layer that rejects a change does not stop the others", () => {
  const calls = [];
  applyVentureMapPalette({
    getStyle: () => ({ layers }),
    setLayoutProperty: (id, prop, value) => calls.push([id, prop, value]),
    setPaintProperty: (id, prop, value) => {
      if (id === "water") throw new Error("nope");
      calls.push([id, prop, value]);
    }
  });
  assert.ok(calls.some(([id]) => id === "park"));
  assert.ok(calls.some(([id, prop]) => id === "poi_label" && prop === "visibility"));
});
