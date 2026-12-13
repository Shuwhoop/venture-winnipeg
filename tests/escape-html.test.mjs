import assert from "node:assert/strict";
import test from "node:test";

import { escapeHtml } from "../lib/escape-html.ts";

test("user text can't add HTML or break out of an attribute", () => {
  assert.equal(
    escapeHtml(`<script>alert("x")</script> & 'y'`),
    "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#039;y&#039;"
  );
  assert.equal(escapeHtml("Café Joe"), "Café Joe");
});
