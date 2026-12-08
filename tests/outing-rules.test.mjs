import test from "node:test";
import assert from "node:assert/strict";

const scheduling = await import(
  new URL(
    "../lib/outings/scheduling.ts",
    import.meta.url
  ).href
);

const constraints = await import(
  new URL(
    "../lib/outings/constraints.ts",
    import.meta.url
  ).href
);

const drafts = await import(
  new URL(
    "../lib/outings/outing-draft.ts",
    import.meta.url
  ).href
);

const {
  getEarliestAvailableStart,
  getEventIntervals,
  getPlaceIntervals,
  isAvailableForSlot,
  parseClockTime,
  parseDurationHours
} = scheduling;

const {
  fitsTransportation,
  getBudgetLimit,
  getEstimatedCost,
  isWithinBudget
} = constraints;

const {
  parseOutingDraft
} = drafts;

function validDraft() {
  return {
    planningMode: "group",
    buildMethod: "surprise",
    outingTypeId: "night-out",
    outingTypeTitle: "Night out",
    date: "2026-12-04",
    startTime: "19:00",
    duration: "3 hours",
    interests: ["Food", "Live music"],
    neighbourhoods: ["Downtown"],
    budget: "under-80",
    transportation: "Transit",
    alcoholFree: false,
    partySize: 3,
    maxTravelMinutes: 20,
    mustIncludeTerms: [],
    avoidTerms: [],
    discoveryPreference: "best",
    visitedListingKeys: [],
    visitedEventOccurrenceKeys: [],
    stopMix: {
      food: 1,
      events: 1,
      drinks: 1
    },
    totalStops: 3,
    allowedKinds: [
      "food",
      "event",
      "drinks"
    ],
    anchorListingKey: null,
    anchorListingName: null,
    soloVibe: null,
    soloPace: null,
    groupVibe: "friends-night",
    groupPriority: "everyone-happy",
    createdAt: "2026-12-02T18:00:00.000Z"
  };
}

test("the shared draft contract normalizes one request for every outing surface", () => {
  const draft = validDraft();
  draft.alcoholFree = true;

  const parsed = parseOutingDraft(draft);

  assert.ok(parsed);
  assert.deepEqual(
    parsed.allowedKinds,
    ["food", "event"]
  );
  assert.equal(parsed.stopMix.drinks, 0);
  assert.equal(parsed.partySize, 3);
});

test("an anchor request without an anchor is rejected", () => {
  const draft = validDraft();
  draft.buildMethod = "anchor";

  assert.equal(
    parseOutingDraft(draft),
    null
  );
});

test("clock and duration parsing enforce the supported outing window", () => {
  assert.equal(parseClockTime("19:30"), 1170);
  assert.equal(parseClockTime("25:00"), null);
  assert.equal(parseDurationHours("1 hour"), 2);
  assert.equal(parseDurationHours("8 hours"), 6);
  assert.equal(parseDurationHours("3.5 hours"), 3.5);
  assert.equal(parseDurationHours("5+ hours"), 5);
});

test("overnight place hours remain available after midnight", () => {
  const intervals = getPlaceIntervals(
    {
      weeklyHours: {
        friday: {
          open: "20:00",
          close: "02:00"
        },
        saturday: {
          open: "10:00",
          close: "18:00"
        }
      }
    },
    "2026-12-05"
  );

  assert.deepEqual(intervals, [
    {
      start: 600,
      end: 1080
    },
    {
      start: -240,
      end: 120
    }
  ]);
});

test("event timestamps are converted into Winnipeg-relative minutes", () => {
  const event = getEventIntervals(
    {
      startAt: "2026-12-05T00:30:00.000Z",
      endAt: "2026-12-05T02:00:00.000Z",
      timezone: "America/Winnipeg"
    },
    "2026-12-04"
  );

  assert.deepEqual(event, {
    intervals: [
      {
        start: 1170,
        end: 1260
      }
    ],
    fixedStart: 1170
  });
});

test("a stop that cannot fit the remaining window is treated as impossible", () => {
  const candidate = {
    intervals: [
      {
        start: 1080,
        end: 1140
      }
    ]
  };

  assert.equal(
    isAvailableForSlot(
      candidate,
      1080,
      90
    ),
    false
  );

  assert.equal(
    getEarliestAvailableStart(
      candidate,
      1080,
      90,
      1200
    ),
    null
  );
});

test("budget rules reject a known over-budget route", () => {
  assert.equal(
    getBudgetLimit("under-40"),
    40
  );

  assert.equal(
    isWithinBudget(25, 20, 40),
    false
  );

  assert.equal(
    getEstimatedCost({
      type: "event",
      price: "Free admission"
    }),
    0
  );
});

test("travel limits reject unrealistic walking legs", () => {
  const downtown = {
    latitude: 49.8951,
    longitude: -97.1384
  };

  const corydon = {
    latitude: 49.8728,
    longitude: -97.1734
  };

  assert.equal(
    fitsTransportation(
      downtown,
      corydon,
      "Walking",
      20
    ),
    false
  );

  assert.equal(
    fitsTransportation(
      downtown,
      corydon,
      "Driving",
      20
    ),
    true
  );
});
