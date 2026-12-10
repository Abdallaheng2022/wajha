import { test } from "node:test";
import assert from "node:assert/strict";
import { setupEmail } from "./setup-email.ts";

const m = setupEmail({ name: "<b>Ali</b>", brand: "Mado & Co", url: "https://x.test/claim/setup?token=abc", expires: new Date("2026-12-17T10:00:00Z") });

test("setupEmail escapes user text in html", () => {
  assert.ok(m.html.includes("&lt;b&gt;Ali&lt;/b&gt;"));
  assert.ok(m.html.includes("Mado &amp; Co"));
  assert.ok(!m.html.includes("<b>Ali"));
});

test("setupEmail puts the link in both parts", () => {
  assert.ok(m.text.includes("https://x.test/claim/setup?token=abc"));
  assert.ok(m.html.includes('href="https://x.test/claim/setup?token=abc"'));
});
