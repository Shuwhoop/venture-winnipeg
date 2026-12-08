import test from "node:test";
import assert from "node:assert/strict";

import { nextSheetHeight } from "../lib/map-sheet.ts";

test("a tap steps up and wraps back to peek", () => {
  assert.equal(nextSheetHeight("peek", 0), "half");
  assert.equal(nextSheetHeight("half", 3), "full");
  assert.equal(nextSheetHeight("full", -5), "peek");
});

test("dragging up or down moves one step", () => {
  assert.equal(nextSheetHeight("peek", -80), "half");
  assert.equal(nextSheetHeight("half", -80), "full");
  assert.equal(nextSheetHeight("full", 80), "half");
  assert.equal(nextSheetHeight("half", 80), "peek");
});

test("dragging past either end stays there", () => {
  assert.equal(nextSheetHeight("full", -200), "full");
  assert.equal(nextSheetHeight("peek", 200), "peek");
});

test("a small wobble that is not a tap changes nothing", () => {
  assert.equal(nextSheetHeight("half", 20), "half");
  assert.equal(nextSheetHeight("half", -20), "half");
});
