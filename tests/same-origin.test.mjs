import test from "node:test";
import assert from "node:assert/strict";

const { isSameOriginRequest } = await import(
  new URL("../lib/api/same-origin.ts", import.meta.url).href
);

function request(url, origin) {
  return new Request(url, {
    method: "POST",
    headers: origin ? { origin } : {}
  });
}

test("allows requests with no Origin header", () => {
  assert.equal(isSameOriginRequest(request("https://venture.test/api/x"), undefined), true);
});

test("allows our own origin, by request address or app URL", () => {
  assert.equal(
    isSameOriginRequest(request("https://preview.venture.test/api/x", "https://preview.venture.test"), undefined),
    true
  );
  assert.equal(
    isSameOriginRequest(request("http://internal:3000/api/x", "https://venture.test"), "https://venture.test/"),
    true
  );
});

test("blocks other sites and look-alikes", () => {
  const url = "https://venture.test/api/x";
  assert.equal(isSameOriginRequest(request(url, "https://evil.test"), "https://venture.test"), false);
  assert.equal(isSameOriginRequest(request(url, "https://venture.test.evil.test"), undefined), false);
  assert.equal(isSameOriginRequest(request(url, "http://venture.test"), undefined), false);
  assert.equal(isSameOriginRequest(request(url, "null"), "not a url"), false);
});
