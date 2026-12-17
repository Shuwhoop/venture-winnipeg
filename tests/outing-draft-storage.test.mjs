import { test } from "node:test";
import assert from "node:assert/strict";

import {
  OUTING_START_POINT_KEY,
  readOutingDraftJson,
  writeOutingDraft
} from "../lib/outings/draft-storage.ts";
import { OUTING_DRAFT_KEY } from "../lib/outings/outing-draft.ts";

function memoryStorage() {
  const values = new Map();
  return {
    values,
    getItem: (key) => (values.has(key) ? values.get(key) : null),
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key)
  };
}

const point = { latitude: 49.895, longitude: -97.138 };

test("the long-lived draft never holds the Near me location", () => {
  const local = memoryStorage();
  const session = memoryStorage();

  writeOutingDraft({ title: "Night out", startPoint: point }, local, session);

  const stored = JSON.parse(local.getItem(OUTING_DRAFT_KEY));
  assert.equal(stored.startPoint, null);
  assert.deepEqual(JSON.parse(session.getItem(OUTING_START_POINT_KEY)), point);
});

test("reading adds this tab's location back", () => {
  const local = memoryStorage();
  const session = memoryStorage();

  writeOutingDraft({ title: "Night out", startPoint: point }, local, session);

  assert.deepEqual(JSON.parse(readOutingDraftJson(local, session)).startPoint, point);
});

test("a new tab (empty session) has no location", () => {
  const local = memoryStorage();

  writeOutingDraft({ title: "Night out", startPoint: point }, local, memoryStorage());

  assert.equal(JSON.parse(readOutingDraftJson(local, memoryStorage())).startPoint, null);
});

test("an old draft that still holds a location is read without it", () => {
  const local = memoryStorage();
  local.setItem(OUTING_DRAFT_KEY, JSON.stringify({ title: "Old", startPoint: point }));

  assert.equal(JSON.parse(readOutingDraftJson(local, memoryStorage())).startPoint, null);
});

test("a draft without Near me clears an earlier location", () => {
  const local = memoryStorage();
  const session = memoryStorage();

  writeOutingDraft({ title: "A", startPoint: point }, local, session);
  writeOutingDraft({ title: "B", startPoint: null }, local, session);

  assert.equal(session.getItem(OUTING_START_POINT_KEY), null);
});

test("no draft reads as null", () => {
  assert.equal(readOutingDraftJson(memoryStorage(), memoryStorage()), null);
});
