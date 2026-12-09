import test from "node:test";
import assert from "node:assert/strict";

const hours = await import(
  new URL("../lib/admin/weekly-hours.ts", import.meta.url).href
);

const lunchAndDinner = [
  { open: "11:00", close: "14:00" },
  { open: "17:00", close: "22:00" }
];

test("saving keeps split hours, single periods and closed days", () => {
  assert.deepEqual(
    hours.sanitizeWeeklyHours({
      monday: lunchAndDinner,
      tuesday: { open: "09:00", close: "17:00" },
      wednesday: { closed: true },
      thursday: [{ open: "10:00", close: "02:00" }],
      someday: { open: "09:00", close: "17:00" }
    }),
    {
      monday: lunchAndDinner,
      tuesday: { open: "09:00", close: "17:00" },
      wednesday: { closed: true },
      thursday: { open: "10:00", close: "02:00" }
    }
  );
});

test("saving rejects bad times instead of dropping them", () => {
  assert.throws(
    () => hours.sanitizeWeeklyHours({ monday: { open: "9", close: "17:00" } }),
    /monday hours/
  );
  assert.throws(
    () => hours.sanitizeWeeklyHours({ monday: [{ open: "11:00", close: "" }] }),
    /monday hours/
  );
  assert.throws(() => hours.sanitizeWeeklyHours([]), /could not be read/);
});

test("editor spots split-hour days and shows them readably", () => {
  assert.deepEqual(hours.splitPeriods(lunchAndDinner), lunchAndDinner);
  assert.equal(hours.splitPeriods([{ open: "11:00", close: "14:00" }]), null);
  assert.equal(hours.splitPeriods({ open: "11:00", close: "14:00" }), null);
  assert.equal(hours.splitPeriods({ closed: true }), null);
  assert.equal(hours.formatPeriods(lunchAndDinner), "11:00–14:00, 17:00–22:00");
});
