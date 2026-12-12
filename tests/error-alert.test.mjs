import test from "node:test";
import assert from "node:assert/strict";

const { buildErrorAlert, cleanAlertPath, errorFingerprint, errorAlertsEnabled } = await import(
  new URL("../lib/notifications/error-alert-format.ts", import.meta.url).href
);

test("drops query strings and hashes from the page", () => {
  assert.equal(cleanAlertPath("/outings/abc?token=secret&email=a@b.c"), "/outings/abc");
  assert.equal(cleanAlertPath("/explore#map"), "/explore");
  assert.equal(cleanAlertPath(""), "/");
});

test("same error on different ids shares one fingerprint", () => {
  const a = errorFingerprint("route", "/api/outings/12", "row 41 failed");
  const b = errorFingerprint("route", "/api/outings/99?x=1", "row 42 failed");
  assert.equal(a, b);
  assert.notEqual(a, errorFingerprint("render", "/api/outings/12", "row 41 failed"));
});

test("builds a short, readable email", () => {
  const alert = buildErrorAlert(
    { source: "render", path: "/admin?x=1", error: new Error("boom\n  on two lines"), reference: "d123" },
    "production",
    new Date("2026-12-12T15:00:00Z")
  );
  assert.equal(alert.subject, "Venture error: /admin — boom on two lines");
  assert.match(alert.text, /Page: \/admin\n/);
  assert.match(alert.text, /Reference: d123/);
  assert.doesNotMatch(alert.text, /x=1/);
});

test("reads non-Error values and caps long messages", () => {
  const alert = buildErrorAlert({ source: "route", path: "/", error: { message: "x".repeat(900) } }, "production", new Date());
  assert.ok(alert.text.includes("x".repeat(300)));
  assert.ok(!alert.text.includes("x".repeat(301)));
  assert.match(buildErrorAlert({ source: "route", path: "/", error: "plain" }, "p", new Date()).text, /Error: Error: plain/);
});

test("only the live site sends, and it can be switched off", () => {
  assert.equal(errorAlertsEnabled({ VERCEL_ENV: "production" }), true);
  assert.equal(errorAlertsEnabled({ VERCEL_ENV: "preview" }), false);
  assert.equal(errorAlertsEnabled({}), false);
  assert.equal(errorAlertsEnabled({ VERCEL_ENV: "production", VENTURE_ERROR_ALERTS: "OFF" }), false);
});
