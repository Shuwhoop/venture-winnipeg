import test from "node:test";
import assert from "node:assert/strict";

const scoring = await import(
  new URL("../lib/outings/outing-scoring.ts", import.meta.url).href
);

// 2026-12-04 is a Friday; the window is 7 pm to 10 pm (minutes from midnight).
const windowStart = 19 * 60;
const windowEnd = 22 * 60;

function draft(overrides = {}) {
  return {
    planningMode: "group",
    buildMethod: "mix",
    outingTypeId: "night-out",
    date: "2026-12-04",
    interests: [],
    neighbourhoods: [],
    alcoholFree: false,
    mustIncludeTerms: [],
    avoidTerms: [],
    discoveryPreference: "best",
    visitedListingKeys: [],
    visitedEventOccurrenceKeys: [],
    anchorListingKey: null,
    soloVibe: null,
    soloPace: null,
    groupVibe: null,
    groupPriority: null,
    ...overrides
  };
}

function place(overrides = {}) {
  return {
    type: "restaurant",
    id: "1",
    name: "Little Table",
    category: "Restaurant",
    subtitle: "",
    description: "Neighbourhood dining room",
    neighbourhood: "Exchange District",
    placeType: "restaurant",
    price: "$$",
    verification: "verified_venture",
    weeklyHours: {
      friday: { open: "17:00", close: "23:00" }
    },
    ...overrides
  };
}

test("scoreListing adds points for must-include terms, area and good ratings", () => {
  const plain = scoring.scoreListing(place(), draft()).score;

  assert.equal(
    scoring.scoreListing(place(), draft({ mustIncludeTerms: ["dining"] })).score,
    plain + 12
  );
  assert.equal(
    scoring.scoreListing(place(), draft({ neighbourhoods: ["Exchange District"] })).score,
    plain + 8
  );
  assert.equal(
    scoring.scoreListing(place(), draft({ neighbourhoods: ["St. Vital"] })).score,
    plain - 3
  );
  assert.equal(
    scoring.scoreListing(place({ rating: 4.6 }), draft()).score,
    plain + 2
  );
});

test("scoreListing in 'mix' mode favours places not visited yet", () => {
  const mix = draft({ discoveryPreference: "mix" });
  const fresh = scoring.scoreListing(place(), mix).score;
  const visited = scoring.scoreListing(
    place(),
    { ...mix, visitedListingKeys: ["restaurant-1"] }
  ).score;

  assert.equal(fresh - visited, 14);
});

test("createCandidate keeps an open, trusted place with its cost and kind", () => {
  const candidate = scoring.createCandidate(place(), draft(), windowStart, windowEnd);

  assert.ok(candidate);
  assert.equal(candidate.kind, "food");
  assert.ok(candidate.intervals.length > 0);
});

test("createCandidate drops places that should never be suggested", () => {
  const cases = [
    ["unverified", place({ verification: "unverified" }), draft()],
    [
      "drinks when alcohol-free",
      place({ name: "Corner Cocktail Lounge", category: "Bar", placeType: "bar_pub" }),
      draft({ alcoholFree: true })
    ],
    ["avoided term", place(), draft({ avoidTerms: ["dining"] })],
    [
      "visited when new-only",
      place(),
      draft({ discoveryPreference: "new-only", visitedListingKeys: ["restaurant-1"] })
    ],
    ["marked temporarily closed", place({ openStatus: "temporarily_closed" }), draft()],
    ["marked permanently closed", place({ openStatus: "permanently_closed" }), draft()],
    [
      "closed during the window",
      place({ weeklyHours: { friday: { open: "08:00", close: "15:00" } } }),
      draft()
    ]
  ];

  for (const [label, listing, currentDraft] of cases) {
    assert.equal(
      scoring.createCandidate(listing, currentDraft, windowStart, windowEnd),
      null,
      label
    );
  }
});

test("new-only still allows the visited place the outing is built around", () => {
  const candidate = scoring.createCandidate(
    place(),
    draft({
      discoveryPreference: "new-only",
      visitedListingKeys: ["restaurant-1"],
      anchorListingKey: "restaurant-1"
    }),
    windowStart,
    windowEnd
  );

  assert.ok(candidate);
});

test("getStopDuration: events fill up to 2 hours, places follow solo pace", () => {
  const event = { kind: "event", intervals: [{ start: 1140, end: 1320 }] };

  assert.equal(scoring.getStopDuration(event, draft(), 1140, 1320), 120);
  assert.equal(scoring.getStopDuration(event, draft(), 1290, 1320), null);
  assert.equal(scoring.getStopDuration(event, draft(), 1000, 1320), null);

  const food = { kind: "food", intervals: [] };
  assert.equal(scoring.getStopDuration(food, draft(), 1140, 1320), 60);
  assert.equal(
    scoring.getStopDuration(food, draft({ planningMode: "solo", soloPace: "relaxed" }), 1140, 1320),
    75
  );
  assert.equal(
    scoring.getStopDuration(food, draft({ planningMode: "solo", soloPace: "packed" }), 1140, 1320),
    45
  );
});

test("getStopReason explains events, preferred areas, and the default", () => {
  assert.equal(
    scoring.getStopReason({ listing: { type: "event" } }, draft()),
    "Happening during your outing window."
  );
  assert.equal(
    scoring.getStopReason(
      { listing: place() },
      draft({ neighbourhoods: ["Exchange District"] })
    ),
    "Keeps the route close to your preferred area."
  );
  assert.equal(
    scoring.getStopReason({ listing: place() }, draft()),
    "Fits the route timing and travel plan."
  );
});

test("a place with a normal open status is still suggested", () => {
  for (const openStatus of [undefined, "open", "unknown"]) {
    assert.ok(
      scoring.createCandidate(place({ openStatus }), draft(), windowStart, windowEnd),
      String(openStatus)
    );
  }
});
