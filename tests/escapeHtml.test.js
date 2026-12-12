import test from "node:test";
import assert from "node:assert/strict";
import { escapeHtml } from "../src/lib/escapeHtml.js";

test("escapeHtml neutralizes HTML and quote characters against XSS", () => {
  assert.equal(
    escapeHtml(`<script>alert("x" & 'y')</script>`),
    "&lt;script&gt;alert(&quot;x&quot; &amp; &#39;y&#39;)&lt;/script&gt;"
  );
  assert.equal(escapeHtml(123), "123");
  assert.equal(escapeHtml(null), "null");
});
