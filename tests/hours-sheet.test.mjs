import test from "node:test";
import assert from "node:assert/strict";

const sheet = await import(
  new URL("../lib/admin/hours-sheet.ts", import.meta.url).href
);

test("24-hour, 12-hour and spoken times all become HH:MM", () => {
  assert.equal(sheet.parseTime("11:30"), "11:30");
  assert.equal(sheet.parseTime("7"), "07:00");
  assert.equal(sheet.parseTime("1930"), "19:30");
  assert.equal(sheet.parseTime("7pm"), "19:00");
  assert.equal(sheet.parseTime("7:30 p.m."), "19:30");
  assert.equal(sheet.parseTime("12am"), "00:00");
  assert.equal(sheet.parseTime("12 pm"), "12:00");
  assert.equal(sheet.parseTime("noon"), "12:00");
  assert.equal(sheet.parseTime("midnight"), "00:00");
  assert.equal(sheet.parseTime("24:00"), "00:00");
  assert.equal(sheet.parseTime("13pm"), null);
  assert.equal(sheet.parseTime("9:75"), null);
});

test("day cells handle one period, split lunch and dinner, closed and blank", () => {
  assert.deepEqual(sheet.parseDayCell("11:30-22:00"), { open: "11:30", close: "22:00" });
  assert.deepEqual(sheet.parseDayCell("11am – 2am"), { open: "11:00", close: "02:00" });
  assert.deepEqual(sheet.parseDayCell("11:30-14:00, 17:00-21:00"), [
    { open: "11:30", close: "14:00" },
    { open: "17:00", close: "21:00" }
  ]);
  assert.deepEqual(sheet.parseDayCell("Closed"), { closed: true });
  assert.equal(sheet.parseDayCell("  "), null);
  assert.match(sheet.parseDayCell("lunch only").error, /should look like/);
  assert.match(sheet.parseDayCell("9-9").error, /same time/);
});

test("a full week parses, skipping blank days, and errors name the day", () => {
  const ok = sheet.parseWeek({
    monday: "closed",
    tuesday: "11:30-22:00",
    saturday: "10am-11pm",
    sunday: ""
  });

  assert.equal(ok.ok, true);
  assert.equal(ok.filledDays, 3);
  assert.deepEqual(ok.hours.monday, { closed: true });
  assert.equal(ok.hours.sunday, undefined);

  const bad = sheet.parseWeek({ friday: "late" });
  assert.equal(bad.ok, false);
  assert.match(bad.error, /^Friday:/);
});
