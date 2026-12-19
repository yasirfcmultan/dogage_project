import assert from "node:assert/strict";
import test from "node:test";

import { effectivePublished, faqSchema, localPathSchema, safeWebUrl, sanitizeContent, slugSchema, summarizeHtml } from "../../src/lib/content";
import { emailSchema, hashPassword, passwordSchema, verifyPassword } from "../../src/lib/password";

test("rich-text sanitizing preserves supported blocks and removes unsafe elements", () => {
  const html = sanitizeContent([
    '<h2 id="overview">Overview</h2>',
    '<p><a href="#overview" target="_blank">Overview</a></p>',
    '<img src="/images/example.webp" alt="Example app screen" width="400" height="250" style="width:100%">',
    '<aside class="callout">Installation notes</aside>',
    '<table><tr><th scope="col">Version</th><td>1.0</td></tr></table>',
    '<iframe src="https://www.youtube-nocookie.com/embed/AbC123" title="App introduction"></iframe>',
    '<iframe src="https://example.org/embed/AbC123" title="Unofficial video"></iframe>',
    '<script>excluded-editor-tag</script>',
  ].join(""));
  assert.match(html, /<h2 id="overview">Overview<\/h2>/);
  assert.match(html, /rel="noopener noreferrer"/);
  assert.match(html, /alt="Example app screen"/);
  assert.match(html, /loading="lazy"/);
  assert.match(html, /<aside class="callout">Installation notes<\/aside>/);
  assert.match(html, /<th scope="col">Version<\/th>/);
  assert.match(html, /youtube-nocookie\.com\/embed\/AbC123/);
  assert.match(html, /sandbox="allow-scripts allow-same-origin allow-presentation"/);
  assert.doesNotMatch(html, /<script|excluded-editor-tag|example\.org|style=/);
});

test("CMS validation distinguishes local links, HTTPS sources, slugs, and FAQs", () => {
  assert.equal(safeWebUrl.safeParse("https://developer.example/app").success, true);
  assert.equal(safeWebUrl.safeParse("ftp://developer.example/app").success, false);
  assert.equal(safeWebUrl.safeParse("invalid URL").success, false);
  assert.equal(safeWebUrl.safeParse("https://user@developer.example/app").success, false);
  assert.equal(localPathSchema.safeParse("/category/productivity?q=notes").success, true);
  assert.equal(localPathSchema.safeParse("//developer.example/path").success, false);
  assert.equal(slugSchema.safeParse("offline-maps").success, true);
  assert.equal(slugSchema.safeParse("Offline Maps").success, false);
  assert.equal(faqSchema.safeParse([{ question: "Can I use this offline?", answer: "Download the map first." }]).success, true);
  assert.equal(faqSchema.safeParse([{ question: "Can I use this offline?", answer: "" }]).success, false);
  assert.equal(summarizeHtml("<p>Apps &amp; games</p><p>Android guides</p>"), "Apps & games Android guides");
});

test("scheduled posts become visible at publication time and drafts stay private", () => {
  const scheduled = new Date("2026-12-01T20:00:00Z");
  assert.equal(effectivePublished({ status: "SCHEDULED", publishedAt: scheduled }, new Date("2026-12-01T19:59:59Z")), false);
  assert.equal(effectivePublished({ status: "SCHEDULED", publishedAt: scheduled }, scheduled), true);
  assert.equal(effectivePublished({ status: "DRAFT", publishedAt: scheduled }, scheduled), false);
  assert.equal(effectivePublished({ status: "TRASHED", publishedAt: scheduled }, scheduled), false);
});

test("staff credentials normalize emails, hash valid passwords, and enforce byte limits", async () => {
  assert.equal(emailSchema.parse(" Staff@Example.test "), "staff@example.test");
  assert.equal(passwordSchema.safeParse("short").success, false);
  assert.equal(passwordSchema.safeParse("é".repeat(37)).success, false);
  const password = "unit test password";
  const stored = await hashPassword(password);
  assert.notEqual(stored, password);
  assert.equal(await verifyPassword(password, stored), true);
  assert.equal(await verifyPassword("wrong unit test password", stored), false);
  assert.equal(await verifyPassword(password), false);
});
