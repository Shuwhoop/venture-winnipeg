import test from "node:test";
import assert from "node:assert/strict";

const { describeLoadError } = await import(
  new URL("../lib/admin/load-error.ts", import.meta.url).href
);

test("reads Error, Supabase-style and string errors", () => {
  assert.equal(describeLoadError(new Error("Unable to load places")), "Unable to load places");
  assert.equal(
    describeLoadError({ code: "57014", message: "canceling statement due to statement timeout" }),
    "57014 · canceling statement due to statement timeout"
  );
  assert.equal(describeLoadError("boom"), "boom");
  assert.equal(describeLoadError(null), "Unknown error.");
  assert.equal(describeLoadError(new Error("x".repeat(500))).length, 300);
});
