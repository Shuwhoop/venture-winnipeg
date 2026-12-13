import test from "node:test";
import assert from "node:assert/strict";

const { fetchAllPages } = await import(
  new URL("../lib/supabase/fetch-all-pages.ts", import.meta.url).href
);

// A fake table of `total` rows that, like the real database, returns at
// most 1000 rows per request whatever range is asked for.
function fakeTable(total, { failAt = null } = {}) {
  const calls = [];
  const build = (from, to) => {
    calls.push([from, to]);
    if (failAt !== null && from >= failAt) {
      return Promise.resolve({ data: null, error: { message: "boom" } });
    }
    const end = Math.min(to + 1, total, from + 1000);
    const data = [];
    for (let i = from; i < end; i += 1) data.push(i);
    return Promise.resolve({ data, error: null });
  };
  return { build, calls };
}

test("reads past the 1000-row cap", async () => {
  const table = fakeTable(2500);
  const result = await fetchAllPages(table.build);
  assert.equal(result.error, null);
  assert.equal(result.data.length, 2500);
  assert.equal(result.data[2499], 2499);
  assert.deepEqual(table.calls, [[0, 999], [1000, 1999], [2000, 2999]]);
});

test("an exact multiple of the page size stops after one empty page", async () => {
  const table = fakeTable(2000);
  const result = await fetchAllPages(table.build);
  assert.equal(result.data.length, 2000);
  assert.equal(table.calls.length, 3);
});

test("maxRows stops early and asks for no more than needed", async () => {
  const table = fakeTable(9000);
  const result = await fetchAllPages(table.build, { maxRows: 2500 });
  assert.equal(result.data.length, 2500);
  assert.deepEqual(table.calls.at(-1), [2000, 2499]);
});

test("an error returns the rows read so far and the error", async () => {
  const table = fakeTable(5000, { failAt: 1000 });
  const result = await fetchAllPages(table.build);
  assert.equal(result.data.length, 1000);
  assert.deepEqual(result.error, { message: "boom" });
});
