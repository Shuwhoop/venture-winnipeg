import assert from "node:assert/strict";
import test from "node:test";

import { nextHeaderHidden } from "../lib/header-scroll.ts";

test("header always shows near the top of the page", () => {
  assert.equal(nextHeaderHidden(true, 400, 30), false);
  assert.equal(nextHeaderHidden(false, 0, 60), false);
});

test("scrolling down hides the header", () => {
  assert.equal(nextHeaderHidden(false, 200, 260), true);
});

test("scrolling up shows the header again", () => {
  assert.equal(nextHeaderHidden(true, 900, 880), false);
});

test("tiny scroll jitters keep the current state", () => {
  assert.equal(nextHeaderHidden(true, 500, 497), true);
  assert.equal(nextHeaderHidden(false, 500, 504), false);
});
