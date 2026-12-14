import test from "node:test";
import assert from "node:assert/strict";

const { createTtlCache } = await import(
  new URL("../lib/ttl-cache.ts", import.meta.url).href
);

function clock(start = 0) {
  let time = start;
  return { now: () => time, advance: (ms) => { time += ms; } };
}

test("reuses the loaded value until it expires, then loads again", async () => {
  const time = clock();
  let loads = 0;
  const cache = createTtlCache(async () => ++loads, 1000, time.now);

  assert.equal(await cache.get(), 1);
  time.advance(999);
  assert.equal(await cache.get(), 1);
  time.advance(1);
  assert.equal(await cache.get(), 2);
  assert.equal(loads, 2);
});

test("requests during a load share it", async () => {
  let loads = 0;
  let finish;
  const cache = createTtlCache(
    () => { loads += 1; return new Promise((resolve) => { finish = resolve; }); },
    1000
  );

  const first = cache.get();
  const second = cache.get();
  finish(["place"]);

  assert.deepEqual(await first, ["place"]);
  assert.deepEqual(await second, ["place"]);
  assert.equal(loads, 1);
});

test("a failed load is not kept; the next request tries again", async () => {
  let loads = 0;
  const cache = createTtlCache(async () => {
    loads += 1;
    if (loads === 1) throw new Error("database down");
    return "ok";
  }, 60_000);

  await assert.rejects(cache.get(), /database down/);
  assert.equal(await cache.get(), "ok");
  assert.equal(loads, 2);
});

test("clear forces a fresh load", async () => {
  let loads = 0;
  const cache = createTtlCache(async () => ++loads, 60_000);

  await cache.get();
  cache.clear();
  assert.equal(await cache.get(), 2);
});
