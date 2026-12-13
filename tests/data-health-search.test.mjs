import assert from "node:assert/strict";
import test from "node:test";

import {
  hasSeriousIssue,
  normalizeSearchText,
  searchScore
} from "../lib/admin/data-health-search.ts";

const record = {
  name: "Café Joe's",
  category: "coffee_shop",
  neighbourhood: "Osborne Village",
  slug: "cafe-joes",
  locationLabel: "123 Osborne St",
  status: "published",
  issues: [{ label: "Needs verification" }]
};

test("only problems that break a live listing count as serious", () => {
  assert.equal(hasSeriousIssue([{ code: "unverified" }, { code: "stale-source" }]), false);
  assert.equal(hasSeriousIssue([{ code: "missing-price" }, { code: "closed-place" }]), true);
  assert.equal(hasSeriousIssue([]), false);
});

test("search ignores accents, apostrophes and case", () => {
  assert.equal(normalizeSearchText("Café Joe’s!"), "cafe joes");
  assert.ok(searchScore(record, "cafe joes") > 0);
  assert.ok(searchScore(record, "JOES") > 0);
});

test("every word must match somewhere, across any field", () => {
  assert.ok(searchScore(record, "osborne coffee") > 0);
  assert.ok(searchScore(record, "123 osborne") > 0);
  assert.ok(searchScore(record, "verification") > 0);
  assert.equal(searchScore(record, "osborne pizza"), 0);
});

test("name matches rank above other-field matches", () => {
  assert.equal(searchScore(record, "cafe"), 3);
  assert.equal(searchScore(record, "joes"), 2);
  assert.equal(searchScore(record, "osborne"), 1);
  assert.equal(searchScore(record, ""), 1);
});
