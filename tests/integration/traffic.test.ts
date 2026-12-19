import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

test("consented public views aggregate in PostgreSQL", { skip: !testDatabaseUrl }, async () => {
  process.env.DATABASE_URL = testDatabaseUrl;
  process.env.ALLOW_LOCAL_RATE_LIMIT = "true";
  const { db } = await import("../../src/lib/db");
  const { POST } = await import("../../src/app/api/traffic/route");
  const origin = "http://localhost:3000";
  const slug = `qa-traffic-${randomUUID()}`;
  const draftSlug = `${slug}-private`;
  const path = `/${slug}`;
  const keys = [slug, draftSlug];
  const key = "firstPartyAnalytics";
  const previous = await db.siteSetting.findUnique({ where: { key } });

  function event(target: string, consent = "accepted", source = origin) {
    return new Request(`${origin}/api/traffic`, {
      method: "POST",
      headers: { Origin: source, "Content-Type": "application/json" },
      body: JSON.stringify({ event: "page_view", consent, path: target }),
    });
  }

  function setEnabled(value: boolean) {
    return db.siteSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
  }

  try {
    await db.page.createMany({ data: [
      { slug, title: "Traffic integration page", status: "PUBLISHED", publishedAt: new Date() },
      { slug: draftSlug, title: "Traffic integration draft", status: "DRAFT" },
    ] });

    await setEnabled(false);
    assert.equal((await POST(event(path))).status, 204);
    assert.equal(await db.trafficDaily.count({ where: { path } }), 0);

    await setEnabled(true);
    assert.equal((await POST(event(path, "declined"))).status, 422);
    assert.equal((await POST(event(path, "accepted", "https://example.test"))).status, 403);
    assert.equal((await POST(event(`${path}?filter=recent`))).status, 422);
    for (const privatePath of [`/${draftSlug}`, "/search", "/admin", "/newsletter/unsubscribe"]) {
      assert.equal((await POST(event(privatePath))).status, 204);
      assert.equal(await db.trafficDaily.count({ where: { path: privatePath } }), 0);
    }

    const responses = await Promise.all(Array.from({ length: 12 }, () => POST(event(path))));
    assert.deepEqual(responses.map((response) => response.status), Array(12).fill(204));
    const rows = await db.trafficDaily.findMany({ where: { path } });
    assert.equal(rows.length, 1);
    assert.equal(rows[0].views, 12);
    assert.deepEqual(Object.keys(rows[0]).sort(), ["day", "path", "views"]);

    await db.page.update({
      where: { slug }, data: { seo: { create: { canonicalUrl: "https://example.test/another-page" } } },
    });
    assert.equal((await POST(event(path))).status, 204);
    assert.equal((await db.trafficDaily.findFirstOrThrow({ where: { path } })).views, 12);

    await db.seoMetadata.deleteMany({ where: { page: { slug } } });
    await db.redirect.create({ data: { sourcePath: path, targetPath: "/apps" } });
    assert.equal((await POST(event(path))).status, 204);
    assert.equal((await db.trafficDaily.findFirstOrThrow({ where: { path } })).views, 12);
  } finally {
    await db.redirect.deleteMany({ where: { sourcePath: path } });
    await db.trafficDaily.deleteMany({ where: { path } });
    await db.page.deleteMany({ where: { slug: { in: keys } } });
    if (previous && typeof previous.value === "boolean") await setEnabled(previous.value);
    else if (!previous) await db.siteSetting.deleteMany({ where: { key } });
    await db.$disconnect();
  }
});
