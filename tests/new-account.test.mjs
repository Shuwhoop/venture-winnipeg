import test from "node:test";
import assert from "node:assert/strict";

const { isNewAccountSignIn } = await import(
  new URL("../lib/auth/new-account.ts", import.meta.url).href
);

const NOW = new Date("2026-12-19T21:00:00Z");
const ago = (minutes) => new Date(NOW.getTime() - minutes * 60_000).toISOString();

test("Google sign-up: account made moments ago", () => {
  assert.equal(isNewAccountSignIn({ created_at: ago(0.2), email_confirmed_at: ago(0.2) }, NOW), true);
});

test("email link clicked hours after it was requested", () => {
  assert.equal(isNewAccountSignIn({ created_at: ago(180), email_confirmed_at: ago(0.1) }, NOW), true);
});

test("returning member is not counted", () => {
  assert.equal(isNewAccountSignIn({ created_at: ago(60 * 24 * 30), email_confirmed_at: ago(60 * 24 * 30) }, NOW), false);
  assert.equal(isNewAccountSignIn({ created_at: ago(30), email_confirmed_at: ago(29) }, NOW), false);
});

test("missing or broken dates are not counted", () => {
  assert.equal(isNewAccountSignIn({}, NOW), false);
  assert.equal(isNewAccountSignIn({ created_at: "not a date", email_confirmed_at: null }, NOW), false);
});

test("small clock skew still counts, a future date does not", () => {
  assert.equal(isNewAccountSignIn({ created_at: ago(-0.5) }, NOW), true);
  assert.equal(isNewAccountSignIn({ created_at: ago(-5) }, NOW), false);
});
