import { test } from "node:test";
import assert from "node:assert/strict";

import { safeExternalUrl } from "../lib/safe-url.ts";

test("keeps plain web addresses", () => {
  assert.equal(safeExternalUrl("https://example.com/menu"), "https://example.com/menu");
  assert.equal(safeExternalUrl("  http://example.com  "), "http://example.com");
});

test("refuses script, data and other non-web links", () => {
  assert.equal(safeExternalUrl("javascript:alert(1)"), null);
  assert.equal(safeExternalUrl("JaVaScRiPt:alert(1)"), null);
  assert.equal(safeExternalUrl("java\tscript:alert(1)"), null);
  assert.equal(safeExternalUrl("data:text/html,<script>alert(1)</script>"), null);
  assert.equal(safeExternalUrl("vbscript:msgbox(1)"), null);
  assert.equal(safeExternalUrl("/listings/a-cafe"), null);
  assert.equal(safeExternalUrl("example.com"), null);
});

test("refuses empty values", () => {
  assert.equal(safeExternalUrl(null), null);
  assert.equal(safeExternalUrl(undefined), null);
  assert.equal(safeExternalUrl("   "), null);
});
