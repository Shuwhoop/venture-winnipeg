import test from "node:test";
import assert from "node:assert/strict";

const { buildClientErrorReport, readClientErrorReport } = await import(
  new URL("../lib/client-error-report.ts", import.meta.url).href
);

test("skips server errors (they have a digest and were already emailed)", () => {
  assert.equal(buildClientErrorReport({ message: "x", digest: "123" }, "/", "page"), null);
  assert.equal(buildClientErrorReport(null, "/", "page"), null);
});

test("builds a capped report with the page only", () => {
  const error = new TypeError("y".repeat(900));
  const report = buildClientErrorReport(error, "/explore", "page");
  assert.equal(report.kind, "page");
  assert.equal(report.path, "/explore");
  assert.equal(report.name, "TypeError");
  assert.equal(report.message.length, 500);
  assert.ok(report.stack.split("\n").length <= 8);
});

test("server accepts only the expected shape", () => {
  assert.equal(readClientErrorReport(null), null);
  assert.equal(readClientErrorReport("boom"), null);
  assert.equal(readClientErrorReport({ kind: "other", message: "x" }), null);
  assert.equal(readClientErrorReport({ kind: "page", message: "  " }), null);
  assert.equal(readClientErrorReport({ kind: "page", message: 5 }), null);

  const report = readClientErrorReport({
    kind: "whole-app",
    message: "Cannot read properties of undefined",
    path: "/saved?token=secret#x",
    name: 42,
    stack: "a\n".repeat(50),
    extra: "ignored"
  });
  assert.deepEqual(Object.keys(report).sort(), ["kind", "message", "name", "path", "stack"]);
  assert.equal(report.path, "/saved");
  assert.equal(report.name, "Error");
  assert.equal(report.stack.split("\n").length, 8);
});

test("paths that are not site paths become /", () => {
  assert.equal(readClientErrorReport({ kind: "page", message: "m", path: "https://evil.test/x" }).path, "/");
  assert.equal(readClientErrorReport({ kind: "page", message: "m" }).path, "/");
});
