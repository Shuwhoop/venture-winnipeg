import assert from "node:assert/strict";
import test from "node:test";

import {
  buildReadyPlanDraft,
  describeReadyPlan,
  getReadyPlanStart,
  READY_PLANS
} from "../lib/ready-plans.ts";
import { formatDegrees, parseCityPageWeather } from "../lib/weather.ts";

test("ready plans start at 6 p.m. tonight during the day", () => {
  assert.deepEqual(getReadyPlanStart("2026-12-09", 14 * 60 + 15), {
    date: "2026-12-09",
    minutes: 18 * 60,
    isTonight: true
  });
});

test("ready plans start a little after now in the evening", () => {
  // 7:10 p.m. + 45 min = 7:55, rounded up to 8:00.
  assert.equal(getReadyPlanStart("2026-12-09", 19 * 60 + 10).minutes, 20 * 60);
});

test("ready plans move to tomorrow when it is too late tonight", () => {
  assert.deepEqual(getReadyPlanStart("2026-12-31", 21 * 60), {
    date: "2027-01-01",
    minutes: 18 * 60,
    isTonight: false
  });
});

test("ready plan card line names the day and time", () => {
  assert.equal(describeReadyPlan({ date: "2026-12-10", minutes: 18 * 60, isTonight: false }), "Tomorrow · 6 p.m.");
  assert.equal(
    describeReadyPlan({ date: "2026-12-09", minutes: 18 * 60, isTonight: true }),
    "Tonight · 6 p.m."
  );
});

test("plan times drop :00 but keep other minutes", () => {
  assert.equal(describeReadyPlan({ date: "2026-12-09", minutes: 19 * 60 + 45, isTonight: true }), "Tonight · 7:45 p.m.");
});

test("ready plan drafts carry the lineup and start time", () => {
  const plan = READY_PLANS.find((item) => item.id === "cozy-and-cheap");
  const draft = buildReadyPlanDraft(plan, {
    start: { date: "2026-12-10", minutes: 18 * 60 + 30, isTonight: false },
    interests: ["Markets"],
    neighbourhoods: [],
    alcoholFree: true,
    visitedListingKeys: [],
    visitedEventOccurrenceKeys: [],
    createdAt: "2026-12-09T20:00:00.000Z"
  });

  assert.equal(draft.date, "2026-12-10");
  assert.equal(draft.startTime, "18:30");
  assert.equal(draft.duration, "3 hours");
  assert.deepEqual(draft.stopMix, { food: 1, events: 1, drinks: 0 });
  assert.deepEqual(draft.allowedKinds, ["food", "event"]);
  assert.equal(draft.totalStops, 2);
  assert.equal(draft.buildMethod, "mix");
  assert.equal(draft.planningMode, "solo");
  assert.equal(draft.alcoholFree, true);
});

const NOW = Date.parse("2026-12-09T20:00:00Z");

function cityPage(conditions) {
  return { properties: { currentConditions: conditions } };
}

test("weather reads temperature, wind chill and condition", () => {
  assert.deepEqual(
    parseCityPageWeather(
      cityPage({
        timestamp: { en: "2026-12-09T19:00:00Z" },
        temperature: { value: { en: -18.4 } },
        windChill: { value: { en: -27 } },
        condition: { en: "Mostly Cloudy" }
      }),
      NOW
    ),
    { temperature: -18, feelsLike: -27, condition: "Mostly Cloudy" }
  );
});

test("weather leaves out feels-like when none is reported", () => {
  const weather = parseCityPageWeather(
    cityPage({
      timestamp: { en: "2026-12-09T19:00:00Z" },
      temperature: { value: { en: 2.0 } }
    }),
    NOW
  );

  assert.equal(weather.temperature, 2);
  assert.equal(weather.feelsLike, null);
  assert.equal(weather.condition, null);
});

test("weather is hidden when stale, missing or nonsense", () => {
  const stale = cityPage({
    timestamp: { en: "2026-12-09T14:00:00Z" },
    temperature: { value: { en: -5 } }
  });

  assert.equal(parseCityPageWeather(stale, NOW), null);
  assert.equal(parseCityPageWeather({}, NOW), null);
  assert.equal(parseCityPageWeather(null, NOW), null);
  assert.equal(
    parseCityPageWeather(cityPage({ timestamp: { en: "2026-12-09T19:00:00Z" }, temperature: { value: { en: "" } } }), NOW),
    null
  );
});

test("degrees use a real minus sign and no negative zero", () => {
  assert.equal(formatDegrees(-18), "−18°");
  assert.equal(formatDegrees(0), "0°");
  assert.equal(formatDegrees(-0.2 + 0.2), "0°");
  assert.equal(formatDegrees(4), "4°");
});
