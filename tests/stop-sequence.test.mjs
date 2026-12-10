import test from "node:test";
import assert from "node:assert/strict";

const seq = await import(
  new URL("../lib/outings/stop-sequence.ts", import.meta.url).href
);

const baseDraft = {
  buildMethod: "mix",
  alcoholFree: false,
  stopMix: { food: 1, events: 1, drinks: 1 },
  totalStops: 3,
  allowedKinds: ["food", "event", "drinks"]
};

const allKinds = [{ kind: "food" }, { kind: "event" }, { kind: "drinks" }];

const kinds = (slots) => slots.map((slot) => slot.kind);

test("countSequence counts each stop kind", () => {
  assert.deepEqual(
    seq.countSequence(["food", "event", "food", "drinks"]),
    { food: 2, events: 1, drinks: 1 }
  );
});

test("buildMixSequence starts with food, alternates events, ends with drinks, caps at 5", () => {
  assert.deepEqual(
    seq.buildMixSequence({ food: 2, events: 2, drinks: 1 }),
    ["food", "event", "food", "event", "drinks"]
  );
  assert.deepEqual(
    seq.buildMixSequence({ food: 0, events: 1, drinks: 1 }),
    ["event", "drinks"]
  );
  assert.equal(
    seq.buildMixSequence({ food: 3, events: 3, drinks: 3 }).length,
    5
  );
});

test("surprise uses the pattern for the stop count", () => {
  const draft = { ...baseDraft, buildMethod: "surprise", totalStops: 4 };
  assert.deepEqual(kinds(seq.buildRequestedSlots(draft, allKinds, null)), [
    "food",
    "event",
    "food",
    "drinks"
  ]);
});

test("surprise drops drinks when alcohol-free and fills the gap", () => {
  const draft = {
    ...baseDraft,
    buildMethod: "surprise",
    alcoholFree: true,
    totalStops: 3
  };
  const result = seq.buildSurpriseSequence(draft, allKinds);
  assert.equal(result.length, 3);
  assert.ok(!result.includes("drinks"));
});

test("surprise falls back to available kinds and returns nothing if none fit", () => {
  const draft = {
    ...baseDraft,
    buildMethod: "surprise",
    allowedKinds: ["event"],
    totalStops: 2
  };
  assert.deepEqual(
    seq.buildSurpriseSequence(draft, [{ kind: "food" }]),
    ["food", "food"]
  );
  assert.deepEqual(
    seq.buildSurpriseSequence(
      { ...draft, alcoholFree: true },
      [{ kind: "drinks" }]
    ),
    []
  );
});

test("anchor goes first for food, last for drinks, after first food for events", () => {
  const draft = { ...baseDraft, buildMethod: "anchor" };
  const food = seq.buildRequestedSlots(draft, allKinds, {
    kind: "food",
    listingKey: "restaurant-1"
  });
  assert.deepEqual(food[0], { kind: "food", listingKey: "restaurant-1" });

  const drinks = seq.buildRequestedSlots(draft, allKinds, {
    kind: "drinks",
    listingKey: "restaurant-2"
  });
  assert.deepEqual(drinks.at(-1), { kind: "drinks", listingKey: "restaurant-2" });

  const event = seq.buildRequestedSlots(draft, allKinds, {
    kind: "event",
    listingKey: "event-9"
  });
  assert.deepEqual(kinds(event), ["food", "event", "event", "drinks"]);
  assert.equal(event[1].listingKey, "event-9");
});

test("anchor is ignored outside anchor mode", () => {
  const slots = seq.buildRequestedSlots(baseDraft, allKinds, {
    kind: "food",
    listingKey: "restaurant-1"
  });
  assert.deepEqual(kinds(slots), ["food", "event", "drinks"]);
  assert.ok(slots.every((slot) => slot.listingKey === undefined));
});
