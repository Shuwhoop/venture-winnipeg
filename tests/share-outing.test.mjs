import test from "node:test";
import assert from "node:assert/strict";

const { shareOuting } = await import(
  new URL(
    "../app/build-outing/results/share-outing.ts",
    import.meta.url
  ).href
);

const plan = { title: "Exchange evening", stops: [] };
const draft = { area: "exchange" };

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), { status });
}

function makeDeps(overrides = {}) {
  const calls = { fetch: [], share: [], copy: [], started: 0 };
  const deps = {
    storedDraft: JSON.stringify(draft),
    parseDraft: (value) => value,
    shareText: "Exchange evening: 3 stops",
    fetchShareLink: async (input, init) => {
      calls.fetch.push({ input, init });
      return jsonResponse({ shareUrl: "https://venture.test/s/abc" });
    },
    nativeShare: undefined,
    copyText: async (text) => {
      calls.copy.push(text);
    },
    onStart: () => {
      calls.started += 1;
    },
    ...overrides
  };
  return { deps, calls };
}

test("missing, unreadable or unsupported draft stops before any request", async () => {
  for (const [overrides, expected] of [
    [{ storedDraft: null }, "The outing setup could not be found."],
    [{ storedDraft: "{not json" }, "The outing setup could not be read."],
    [{ parseDraft: () => null }, "The outing setup is incomplete or no longer supported."]
  ]) {
    const { deps, calls } = makeDeps(overrides);
    assert.equal(await shareOuting(plan, deps), expected);
    assert.equal(calls.started, 0);
    assert.equal(calls.fetch.length, 0);
  }
});

test("posts the draft and plan, then copies text and link when there is no share sheet", async () => {
  const { deps, calls } = makeDeps();
  const message = await shareOuting(plan, deps);

  assert.equal(message, "Share link copied to your clipboard.");
  assert.equal(calls.started, 1);
  assert.equal(calls.fetch[0].input, "/api/outings/share");
  assert.equal(calls.fetch[0].init.method, "POST");
  assert.deepEqual(JSON.parse(calls.fetch[0].init.body), { draft, plan });
  assert.deepEqual(calls.copy, [
    "Exchange evening: 3 stops\n\nhttps://venture.test/s/abc"
  ]);
});

test("uses the device share sheet when available", async () => {
  const shared = [];
  const { deps, calls } = makeDeps({
    nativeShare: async (data) => {
      shared.push(data);
    }
  });

  assert.equal(await shareOuting(plan, deps), "Outing shared.");
  assert.deepEqual(shared, [{
    title: "Exchange evening",
    text: "Exchange evening: 3 stops",
    url: "https://venture.test/s/abc"
  }]);
  assert.equal(calls.copy.length, 0);
});

test("closing the share sheet clears the message", async () => {
  const { deps } = makeDeps({
    nativeShare: async () => {
      throw new DOMException("cancelled", "AbortError");
    }
  });

  assert.equal(await shareOuting(plan, deps), "");
});

test("server errors are shown to the person", async () => {
  const cases = [
    [jsonResponse({ error: "Too many shares." }, 429), "Too many shares."],
    [jsonResponse({}, 500), "The share link could not be created."],
    [new Response("<html>oops</html>", { status: 502 }), "Share request failed with status 502."]
  ];

  for (const [response, expected] of cases) {
    const { deps, calls } = makeDeps({
      fetchShareLink: async () => response
    });
    assert.equal(await shareOuting(plan, deps), expected);
    assert.equal(calls.copy.length, 0);
  }
});
