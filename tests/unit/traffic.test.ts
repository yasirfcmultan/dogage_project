import assert from "node:assert/strict";
import test from "node:test";

import { trafficDay, trafficEventSchema, trafficRoute } from "../../src/lib/traffic-path";

test("traffic collection classifies public catalog paths and excludes private paths", () => {
  assert.deepEqual(trafficRoute("/"), { type: "catalog" });
  assert.deepEqual(trafficRoute("/about-us"), { type: "page", slug: "about-us" });
  assert.deepEqual(trafficRoute("/games/logic-puzzle/versions"), {
    type: "app", appType: "GAME", slug: "logic-puzzle", action: "versions",
  });
  assert.deepEqual(trafficRoute("/services/app-discovery"), { type: "service", slug: "app-discovery" });
  for (const path of ["/admin", "/admin/posts/new", "/search", "/newsletter/unsubscribe", "/500", "/api/traffic", "/games/puzzle/settings", "//example.com/x", "/apps?a=1", "/apps#preview", "/apps/older/"]) {
    assert.equal(trafficRoute(path), null, path);
  }
});

test("traffic collection requires explicit consent and a bounded query-free event shape", () => {
  const event = { event: "page_view", path: "/apps", consent: "accepted" };
  assert.equal(trafficEventSchema.safeParse(event).success, true);
  assert.equal(trafficEventSchema.safeParse({ ...event, consent: "declined" }).success, false);
  assert.equal(trafficEventSchema.safeParse({ ...event, path: "/apps?category=media" }).success, false);
  assert.equal(trafficEventSchema.safeParse({ ...event, identifier: "extra field" }).success, false);
});

test("traffic grouping uses calendar dates in UTC", () => {
  assert.equal(trafficDay(new Date("2026-11-28T01:04:03+05:00")).toISOString(), "2026-11-27T00:00:00.000Z");
});
