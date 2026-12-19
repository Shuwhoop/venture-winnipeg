import test from "node:test";
import assert from "node:assert/strict";

const { forgetStoredLocation, isLocationDenied, STORED_LOCATION_KEYS } = await import(
  new URL("../lib/location-privacy.ts", import.meta.url).href
);

function memoryStorage(entries) {
  const map = new Map(entries);
  return {
    map,
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key)
  };
}

test("forgets both the Near me point and the outing start point", () => {
  const storage = memoryStorage([
    ...STORED_LOCATION_KEYS.map((key) => [key, '{"latitude":49.9,"longitude":-97.1}']),
    ["venture:other", "keep"]
  ]);
  forgetStoredLocation(storage);
  for (const key of STORED_LOCATION_KEYS) assert.equal(storage.getItem(key), null, key);
  assert.equal(storage.getItem("venture:other"), "keep");
  assert.equal(STORED_LOCATION_KEYS.length, 2);
});

test("blocked or missing storage does not throw", () => {
  assert.doesNotThrow(() => forgetStoredLocation(null));
  assert.doesNotThrow(() => forgetStoredLocation({ removeItem() { throw new Error("blocked"); } }));
});

test("only a permission refusal counts as denied", () => {
  assert.equal(isLocationDenied({ code: 1 }), true);
  assert.equal(isLocationDenied({ code: 2 }), false);
  assert.equal(isLocationDenied({ code: 3 }), false);
  assert.equal(isLocationDenied(null), false);
});
