import { test } from "node:test";
import assert from "node:assert/strict";

import { isUsableReturnPath, pickReturnPath } from "../lib/return-path.ts";

test("keeps normal app pages with their filters", () => {
  assert.equal(pickReturnPath("/explore?filter=food&area=wolseley"), "/explore?filter=food&area=wolseley");
  assert.equal(pickReturnPath("/listings/some-cafe"), "/listings/some-cafe");
  assert.equal(pickReturnPath("/saved"), "/saved");
});

test("falls back to Home for missing, builder, admin or unsafe paths", () => {
  assert.equal(pickReturnPath(null), "/");
  assert.equal(pickReturnPath(""), "/");
  assert.equal(pickReturnPath("/build-outing"), "/");
  assert.equal(pickReturnPath("/build-outing/results?x=1"), "/");
  assert.equal(pickReturnPath("/admin/places"), "/");
  assert.equal(pickReturnPath("//evil.example"), "/");
  assert.equal(pickReturnPath("https://evil.example"), "/");
  assert.equal(pickReturnPath("/\\evil.example"), "/");
});

test("does not treat look-alike paths as skipped", () => {
  assert.equal(isUsableReturnPath("/build-outings-guide"), true);
});

test("only paths on this site are safe for sign-in's next link", async () => {
  const { isSafeLocalPath } = await import("../lib/return-path.ts");

  assert.equal(isSafeLocalPath("/profile"), true);
  assert.equal(isSafeLocalPath("/explore?area=wolseley#map"), true);
  assert.equal(isSafeLocalPath("//evil.example"), false);
  assert.equal(isSafeLocalPath("/\\evil.example"), false);
  assert.equal(isSafeLocalPath("/\t/evil.example"), false);
  assert.equal(isSafeLocalPath("https://evil.example"), false);
  assert.equal(isSafeLocalPath(""), false);
  assert.equal(isSafeLocalPath(null), false);
});
