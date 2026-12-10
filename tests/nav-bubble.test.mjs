import assert from "node:assert/strict";
import test from "node:test";

import { navIndexAt } from "../lib/nav-bubble.ts";

const tabs = [[0, 80], [80, 160], [160, 240], [240, 320], [320, 400]];

test("picks the tab under the finger", () => {
  assert.equal(navIndexAt(10, tabs), 0);
  assert.equal(navIndexAt(200, tabs), 2);
  assert.equal(navIndexAt(399, tabs), 4);
});

test("a finger past either end picks the nearest tab", () => {
  assert.equal(navIndexAt(-50, tabs), 0);
  assert.equal(navIndexAt(900, tabs), 4);
});

test("no tabs means no pick", () => {
  assert.equal(navIndexAt(10, []), -1);
});
