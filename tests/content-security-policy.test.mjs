import test from "node:test";
import assert from "node:assert/strict";

import { buildContentSecurityPolicy } from "../lib/content-security-policy.ts";

function directive(policy, name) {
  return policy
    .split("; ")
    .find((part) => part.startsWith(name + " "));
}

test("production policy keeps scripts and data to Venture, Supabase and maps", () => {
  const policy = buildContentSecurityPolicy({
    supabaseUrl: "https://abc.supabase.co/"
  });

  assert.equal(directive(policy, "script-src"), "script-src 'self' 'unsafe-inline'");
  assert.equal(
    directive(policy, "connect-src"),
    "connect-src 'self' https://tiles.openfreemap.org https://api.maptiler.com https://abc.supabase.co wss://abc.supabase.co"
  );
  assert.match(policy, /frame-ancestors 'none'/);
  assert.match(policy, /object-src 'none'/);
  assert.match(policy, /form-action 'self'/);
  assert.match(policy, /worker-src 'self' blob:/);
  assert.match(policy, /upgrade-insecure-requests/);
  assert.doesNotMatch(policy, /unsafe-eval|vercel\.live/);
});

test("custom map style host is allowed; bad addresses are ignored", () => {
  const policy = buildContentSecurityPolicy({
    supabaseUrl: "not a url",
    mapStyleUrl: "https://maps.example.com/style.json"
  });

  assert.equal(
    directive(policy, "connect-src"),
    "connect-src 'self' https://tiles.openfreemap.org https://api.maptiler.com https://maps.example.com"
  );
});

test("dev mode allows eval and reload socket; previews allow Vercel toolbar", () => {
  const dev = buildContentSecurityPolicy({ development: true });
  assert.match(directive(dev, "script-src"), /'unsafe-eval'/);
  assert.doesNotMatch(dev, /upgrade-insecure-requests/);

  const preview = buildContentSecurityPolicy({ vercelPreview: true });
  assert.match(directive(preview, "script-src"), /https:\/\/vercel\.live/);
  assert.match(directive(preview, "frame-src"), /https:\/\/vercel\.live/);
});
