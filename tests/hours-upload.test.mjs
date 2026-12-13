import assert from "node:assert/strict";
import test from "node:test";

import {
  isEmptyHours,
  planHoursUpload,
  readHoursSheet,
  summarizeHours
} from "../lib/admin/hours-upload.ts";

const ID_A = "11111111-1111-4111-8111-111111111111";
const ID_B = "22222222-2222-4222-8222-222222222222";
const ID_C = "33333333-3333-4333-8333-333333333333";
const HEADER = "id,name,source_link,monday,tuesday,wednesday,thursday,friday,saturday,sunday";

function sheet(...rows) {
  return [HEADER, ...rows].join("\n");
}

test("full rows with a source are read; blanks counted; problems explained", () => {
  const result = readHoursSheet(
    sheet(
      `${ID_A},Cafe A,https://a.ca,9-17,9-17,9-17,9-17,9-17,10-16,closed`,
      `${ID_B},Cafe B,,9-17,9-17,9-17,9-17,9-17,9-17,9-17`,
      `${ID_C},Cafe C,https://c.ca,9-17,9-17,,,,,`,
      `${ID_C},Cafe D,https://d.ca,,,,,,,`,
      `not-an-id,Cafe E,https://e.ca,9-17,9-17,9-17,9-17,9-17,9-17,9-17`,
      `${ID_C},Cafe F,https://f.ca,banana,9-17,9-17,9-17,9-17,9-17,9-17`
    )
  );

  assert.equal(result.ok, true);
  assert.deepEqual(result.rows.map((row) => row.name), ["Cafe A"]);
  assert.equal(result.rows[0].hours.sunday.closed, true);
  assert.equal(result.blank, 1);
  assert.equal(result.warnings.length, 4);
  assert.match(result.warnings.join("\n"), /no source_link/);
  assert.match(result.warnings.join("\n"), /only 2 of 7 days/);
  assert.match(result.warnings.join("\n"), /isn't a Venture place id/);
  assert.match(result.warnings.join("\n"), /Monday/);
});

test("a sheet missing a column is refused", () => {
  const result = readHoursSheet("id,name,monday\n1,A,9-5");
  assert.equal(result.ok, false);
  assert.match(result.error, /source_link/);
});

test("a spreadsheet byte-order mark doesn't break the header", () => {
  const result = readHoursSheet(`﻿${sheet(`${ID_A},A,https://a.ca,9-5,9-5,9-5,9-5,9-5,9-5,9-5`)}`);
  assert.equal(result.ok, true);
  assert.equal(result.rows.length, 1);
});

test("only places with no saved hours are filled", () => {
  const read = readHoursSheet(
    sheet(
      `${ID_A},A,https://a.ca,9-5,9-5,9-5,9-5,9-5,9-5,9-5`,
      `${ID_B},B,https://b.ca,9-5,9-5,9-5,9-5,9-5,9-5,9-5`,
      `${ID_C},C,https://c.ca,9-5,9-5,9-5,9-5,9-5,9-5,9-5`,
      `${ID_A},A again,https://a.ca,8-4,8-4,8-4,8-4,8-4,8-4,8-4`
    )
  );
  const plan = planHoursUpload(
    read,
    new Map([
      [ID_A, { name: "Cafe A (saved name)", weeklyHours: {} }],
      [ID_B, { name: "Cafe B", weeklyHours: { monday: { closed: true } } }]
    ])
  );

  assert.deepEqual(plan.apply.map((item) => item.name), ["Cafe A (saved name)"]);
  assert.match(plan.warnings.join("\n"), /Cafe B: already has hours/);
  assert.match(plan.warnings.join("\n"), /C: not found/);
  assert.match(plan.warnings.join("\n"), /listed twice/);
});

test("empty hours means null, missing or {}", () => {
  assert.equal(isEmptyHours(null), true);
  assert.equal(isEmptyHours({}), true);
  assert.equal(isEmptyHours({ monday: { closed: true } }), false);
});

test("summaries show Monday and the days that differ", () => {
  const read = readHoursSheet(sheet(`${ID_A},A,https://a.ca,9-17,9-17,9-17,9-17,9-17,10-16,closed`));
  assert.equal(summarizeHours(read.rows[0].hours), "Mon 09:00–17:00 · Sat 10:00–16:00 · Sun closed");

  const same = readHoursSheet(sheet(`${ID_A},A,https://a.ca,9-5,9-5,9-5,9-5,9-5,9-5,9-5`));
  assert.match(summarizeHours(same.rows[0].hours), /^Every day /);
});
