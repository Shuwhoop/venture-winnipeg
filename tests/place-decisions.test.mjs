import test from "node:test";
import assert from "node:assert/strict";

const decisions = await import(
  new URL("../lib/admin/place-decisions.ts", import.meta.url).href
);

const ID_A = "11111111-1111-4111-8111-111111111111";
const ID_B = "22222222-2222-4222-8222-222222222222";
const ID_C = "33333333-3333-4333-8333-333333333333";

test("quoted fields with commas, quotes and line breaks parse correctly", () => {
  const rows = decisions.parseCsv('﻿a,b\r\n"x, ""y""","line\nbreak"\r\n');

  assert.deepEqual(rows, [["a", "b"], ['x, "y"', "line\nbreak"]]);
});

test("decisions become draft or archived changes, and keep/blank rows are left alone", () => {
  const csv = [
    "your_decision,name,why,id",
    `unpublish,Far Place,"Outside, far",${ID_A}`,
    `Merge,Copy,"Looks like a duplicate of ""X""",${ID_B}`,
    `,Fine Place,ok,${ID_C}`,
    "keep,Also Fine,ok,44444444-4444-4444-8444-444444444444"
  ].join("\n");
  const plan = decisions.planDecisions(csv);

  assert.deepEqual(plan.changes, [
    { id: ID_A, name: "Far Place", decision: "unpublish", toStatus: "draft" },
    { id: ID_B, name: "Copy", decision: "merge", toStatus: "archived" }
  ]);
  assert.equal(plan.kept, 2);
  assert.deepEqual(plan.problems, []);
});

test("bad ids, typos and repeated rows are reported instead of applied", () => {
  const csv = [
    "your_decision,name,id",
    "unpublish,No Id,",
    `delete,Typo,${ID_A}`,
    `unpublish,First,${ID_B}`,
    `merge,Again,${ID_B}`
  ].join("\n");
  const plan = decisions.planDecisions(csv);

  assert.equal(plan.changes.length, 1);
  assert.equal(plan.problems.length, 3);
  assert.match(plan.problems[1], /"delete" isn't keep/);
});

test("a file without the decision column is rejected", () => {
  const plan = decisions.planDecisions("name,id\nX,Y");

  assert.equal(plan.changes.length, 0);
  assert.match(plan.problems[0], /your_decision/);
});
