import test from "node:test";
import assert from "node:assert/strict";

const featured = await import(
  new URL("../lib/featured-outing.ts", import.meta.url).href
);

function outing(id, overrides = {}) {
  return {
    id,
    status: "published",
    startsOn: "2026-12-07",
    endsOn: "2026-12-13",
    updatedAt: "2026-12-01T00:00:00Z",
    ...overrides
  };
}

test("today in Winnipeg is UTC minus 5 hours", () => {
  assert.equal(featured.getWinnipegDateKey(new Date("2026-12-11T04:59:00Z")), "2026-12-10");
  assert.equal(featured.getWinnipegDateKey(new Date("2026-12-11T05:00:00Z")), "2026-12-11");
});

test("only a published outing whose dates include today is live", () => {
  const today = "2026-12-10";
  assert.equal(featured.pickLiveFeaturedOuting([outing("a", { status: "draft" })], today), null);
  assert.equal(featured.pickLiveFeaturedOuting([outing("a", { status: "archived" })], today), null);
  assert.equal(featured.pickLiveFeaturedOuting([outing("a", { startsOn: "2026-12-11", endsOn: "2026-12-12" })], today), null);
  assert.equal(featured.pickLiveFeaturedOuting([outing("a", { endsOn: "2026-12-09" })], today), null);
  assert.equal(featured.pickLiveFeaturedOuting([outing("a", { startsOn: today, endsOn: today })], today).id, "a");
});

test("when two overlap, the newer start wins, then the newer edit", () => {
  const today = "2026-12-10";
  assert.equal(
    featured.pickLiveFeaturedOuting([outing("old"), outing("new", { startsOn: "2026-12-09" })], today).id,
    "new"
  );
  assert.equal(
    featured.pickLiveFeaturedOuting([outing("a"), outing("b", { updatedAt: "2026-12-05T00:00:00Z" })], today).id,
    "b"
  );
});

test("dates read short: one day, same month, across months", () => {
  assert.equal(featured.formatFeaturedDates("2026-12-11", "2026-12-11"), "Dec 11");
  assert.equal(featured.formatFeaturedDates("2026-12-11", "2026-12-17"), "Dec 11 – 17");
  assert.equal(featured.formatFeaturedDates("2026-12-28", "2027-01-03"), "Dec 28 – Jan 3");
});
