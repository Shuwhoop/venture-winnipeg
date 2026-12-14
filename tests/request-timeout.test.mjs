import test from "node:test";
import assert from "node:assert/strict";

const {
  createFetchWithTimeout,
  getTimeoutForUrl,
  RequestTimeoutError,
  REQUEST_TIMEOUT_MS,
  STORAGE_TIMEOUT_MS,
  TIMEOUT_MESSAGE,
  withTimeoutSignal
} = await import(
  new URL("../lib/request-timeout.ts", import.meta.url).href
);

// A fetch that never answers until its signal aborts, like a stuck database.
// (Node's timeout timer doesn't keep a test alive, so this one does.)
const hangingFetch = (_input, init) =>
  new Promise((_resolve, reject) => {
    const keepAlive = setTimeout(() => {}, 5000);
    init.signal.addEventListener("abort", () => {
      clearTimeout(keepAlive);
      reject(init.signal.reason);
    });
  });

test("a stuck request ends with a friendly timeout error", async () => {
  const fetchWithLimit = createFetchWithTimeout(hangingFetch, () => 20);
  await assert.rejects(fetchWithLimit("/api/outings/options"), (error) => {
    assert.ok(error instanceof RequestTimeoutError);
    assert.equal(error.message, TIMEOUT_MESSAGE);
    return true;
  });
});

test("a fast request passes through untouched", async () => {
  const response = new Response("ok");
  const fetchWithLimit = createFetchWithTimeout(async () => response, () => 1000);
  assert.equal(await fetchWithLimit("/api/profile"), response);
});

test("the caller's own cancel still comes through as an AbortError", async () => {
  const fetchWithLimit = createFetchWithTimeout(hangingFetch, () => 1000);
  const controller = new AbortController();
  const pending = fetchWithLimit("/api/outings/options", { signal: controller.signal });
  controller.abort();
  await assert.rejects(pending, (error) => {
    assert.equal(error.name, "AbortError");
    return true;
  });
});

test("other network failures are not called timeouts", async () => {
  const fetchWithLimit = createFetchWithTimeout(async () => {
    throw new TypeError("fetch failed");
  }, () => 1000);
  await assert.rejects(fetchWithLimit("/api/x"), { name: "TypeError" });
});

test("file storage gets a longer limit than database calls", () => {
  assert.equal(getTimeoutForUrl("https://x.supabase.co/rest/v1/places"), REQUEST_TIMEOUT_MS);
  assert.equal(
    getTimeoutForUrl(new URL("https://x.supabase.co/storage/v1/object/avatars/a.png")),
    STORAGE_TIMEOUT_MS
  );
});

test("joined signal follows the caller even without AbortSignal.any", () => {
  const original = AbortSignal.any;
  AbortSignal.any = undefined;
  try {
    const controller = new AbortController();
    const signal = withTimeoutSignal(controller.signal, 1000);
    assert.equal(signal.aborted, false);
    controller.abort();
    assert.equal(signal.aborted, true);
  } finally {
    AbortSignal.any = original;
  }
});
