import assert from "node:assert/strict";
import test from "node:test";

import { clampReviewIndex, reviewShortcutFor } from "../lib/admin/review-shortcuts.ts";

const draft = { live: false, hasSource: true };
const live = { live: true, hasSource: true };

test("letters and arrows map to actions on the current card", () => {
  assert.equal(reviewShortcutFor({ key: "j" }, draft), "next");
  assert.equal(reviewShortcutFor({ key: "ArrowDown" }, draft), "next");
  assert.equal(reviewShortcutFor({ key: "K" }, draft), "previous");
  assert.equal(reviewShortcutFor({ key: "v" }, draft), "verify");
  assert.equal(reviewShortcutFor({ key: "p" }, draft), "verify-publish");
  assert.equal(reviewShortcutFor({ key: "h" }, draft), "hide");
  assert.equal(reviewShortcutFor({ key: "o" }, draft), "open-source");
  assert.equal(reviewShortcutFor({ key: "e" }, draft), "edit");
  assert.equal(reviewShortcutFor({ key: "x" }, draft), null);
});

test("publish is for drafts only; live listings just verify", () => {
  assert.equal(reviewShortcutFor({ key: "p" }, live), null);
  assert.equal(reviewShortcutFor({ key: "v" }, live), "verify");
});

test("no official source: no verify, publish or open", () => {
  const noSource = { live: false, hasSource: false };
  assert.equal(reviewShortcutFor({ key: "v" }, noSource), null);
  assert.equal(reviewShortcutFor({ key: "p" }, noSource), null);
  assert.equal(reviewShortcutFor({ key: "o" }, noSource), null);
  assert.equal(reviewShortcutFor({ key: "e" }, noSource), "edit");
});

test("typing in a field or using Ctrl/Cmd/Alt leaves keys alone", () => {
  assert.equal(reviewShortcutFor({ key: "v", targetTag: "input" }, draft), null);
  assert.equal(reviewShortcutFor({ key: "v", targetTag: "TEXTAREA" }, draft), null);
  assert.equal(reviewShortcutFor({ key: "v", targetEditable: true }, draft), null);
  assert.equal(reviewShortcutFor({ key: "p", ctrlKey: true }, draft), null);
  assert.equal(reviewShortcutFor({ key: "v", metaKey: true }, draft), null);
});

test("with no card left, only moving does anything", () => {
  assert.equal(reviewShortcutFor({ key: "v" }, null), null);
  assert.equal(reviewShortcutFor({ key: "j" }, null), "next");
});

test("current card index stays in range", () => {
  assert.equal(clampReviewIndex(5, 3), 2);
  assert.equal(clampReviewIndex(-1, 3), 0);
  assert.equal(clampReviewIndex(1, 0), 0);
  assert.equal(clampReviewIndex(Number.NaN, 4), 0);
});
