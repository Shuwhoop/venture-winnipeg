import test from "node:test";
import assert from "node:assert/strict";

const match = await import(
  new URL("../lib/outings/listing-match.ts", import.meta.url).href
);

const bar = {
  type: "restaurant",
  id: "1",
  name: "Corner Cocktail Lounge",
  category: "Bar",
  subtitle: "",
  description: "Live music on Fridays",
  neighbourhood: "Exchange District",
  placeType: "bar_pub"
};

const show = {
  type: "event",
  id: "9",
  name: "Folk Night",
  category: "Concert",
  subtitle: "",
  description: "",
  neighbourhood: "Osborne Village",
  startAt: "2026-12-12T02:30:00Z"
};

test("listing kind: events, drinks and food", () => {
  assert.equal(match.getListingKind(show), "event");
  assert.equal(match.getListingKind(bar), "drinks");
  assert.equal(
    match.getListingKind({ ...bar, placeType: "restaurant", name: "Pho Hut", category: "Vietnamese", description: "" }),
    "food"
  );
});

test("event occurrence key uses the Winnipeg date, not UTC", () => {
  // 02:30 UTC on Dec 12 is 21:30 on Dec 11 in Winnipeg.
  assert.equal(match.getEventOccurrenceKey(show, "2026-12-11"), "9:2026-12-11");
  assert.equal(match.getEventOccurrenceKey(bar, "2026-12-11"), null);
});

test("interests and search terms match listing text", () => {
  assert.deepEqual(match.getMatchedInterests(bar, ["Live Music", "Museums"]), ["Live Music"]);
  assert.equal(match.matchesAnyTerm(bar, ["  COCKTAIL "]), true);
  assert.equal(match.matchesAnyTerm(bar, []), false);
});

test("previously visited checks places by listing and events by date", () => {
  const draft = {
    date: "2026-12-11",
    visitedListingKeys: ["restaurant-1", "event-9"],
    visitedEventOccurrenceKeys: ["9:2026-12-04"]
  };
  assert.equal(match.isPreviouslyVisited(bar, draft), true);
  assert.equal(match.isPreviouslyVisited(show, draft), false);
  assert.equal(
    match.isPreviouslyVisited(show, { ...draft, visitedEventOccurrenceKeys: ["9:2026-12-11"] }),
    true
  );
});

test("minutes format as 12-hour times, past midnight too", () => {
  assert.equal(match.formatMinutes(19 * 60 + 5), "7:05 PM");
  assert.equal(match.formatMinutes(1440 + 30), "12:30 AM");
});
