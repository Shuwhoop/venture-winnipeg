import assert from "node:assert/strict";
import test from "node:test";

import {
  estimateTravelMinutes,
  estimateTravelMinutesForDistance,
  getTravelMode,
  UNKNOWN_TRAVEL_MINUTES
} from "../lib/outings/travel-estimate.ts";

// The Forks Market to Old Market Square: about 1.4 km in a straight line.
const forks = { latitude: 49.8876, longitude: -97.1312 };
const oldMarketSquare = { latitude: 49.8992, longitude: -97.1373 };

test("reads the builder's transport choices", () => {
  assert.equal(getTravelMode("Walking"), "walking");
  assert.equal(getTravelMode("Transit"), "transit");
  assert.equal(getTravelMode("Bike"), "bike");
  assert.equal(getTravelMode("Cycling"), "bike");
  assert.equal(getTravelMode("Driving"), "driving");
  assert.equal(getTravelMode("Rideshare"), "rideshare");
  assert.equal(getTravelMode("something else"), "transit");
});

test("walking allows for streets, not a straight line", () => {
  // 1 km straight = 1.3 km of street at 4.8 km/h (16.25 min) + 2 min.
  assert.equal(estimateTravelMinutesForDistance(1, "Walking"), 19);
});

test("transit adds getting to the stop and waiting", () => {
  // 5 km straight = 6.5 km at 18 km/h (21.7 min) + 14 min.
  assert.equal(estimateTravelMinutesForDistance(5, "Transit"), 36);
});

test("short hops use walking time when it's quicker", () => {
  // A 400 m hop: walking (~8.5 min) beats the bus (~15.7 min) and parking.
  assert.equal(estimateTravelMinutesForDistance(0.4, "Transit"), 9);
  assert.equal(estimateTravelMinutesForDistance(0.4, "Driving"), 9);
});

test("driving and rideshare include parking or pickup", () => {
  // 5 km straight = 6.5 km at 30 km/h (13 min).
  assert.equal(estimateTravelMinutesForDistance(5, "Driving"), 20);
  assert.equal(estimateTravelMinutesForDistance(5, "Rideshare"), 19);
  // Bike: 6.5 km at 15 km/h (26 min) + 4.
  assert.equal(estimateTravelMinutesForDistance(5, "Bike"), 30);
});

test("same spot still takes a few minutes", () => {
  assert.equal(estimateTravelMinutesForDistance(0, "Walking"), 3);
});

test("uses real coordinates", () => {
  assert.equal(estimateTravelMinutes(forks, oldMarketSquare, "Walking"), 25);
});

test("missing location falls back to a safe guess", () => {
  assert.equal(
    estimateTravelMinutes(forks, { latitude: null, longitude: undefined }, "Walking"),
    UNKNOWN_TRAVEL_MINUTES
  );
});

test("map label uses the same estimate", async () => {
  const { estimateTravelLabel } = await import("../lib/explore-map-utils.ts");
  assert.equal(estimateTravelLabel(1), "≈ 19 min walk");
  assert.equal(estimateTravelLabel(1.6), "≈ 28 min walk");
  // 3 km straight = 3.9 km at 30 km/h (7.8 min) + 7 min parking.
  assert.equal(estimateTravelLabel(3), "≈ 15 min drive");
});

test("renumbers stops and redoes travel after an edit", async () => {
  const { renumberWithTravel } = await import("../lib/outings/travel-estimate.ts");
  const stops = [
    { order: 3, travelFromPreviousMinutes: 99, listing: forks },
    { order: 1, travelFromPreviousMinutes: 99, listing: oldMarketSquare }
  ];
  const result = renumberWithTravel(stops, "Walking");
  assert.deepEqual(result.map((stop) => stop.order), [1, 2]);
  assert.equal(result[0].travelFromPreviousMinutes, null);
  assert.equal(result[1].travelFromPreviousMinutes, 25);
  assert.equal(stops[0].order, 3, "does not change the original stops");
});
