import { z } from "zod";

const catalogPaths = new Set([
  "/", "/apps", "/games", "/categories", "/latest-updates", "/popular-apps",
  "/popular-games", "/upcoming", "/trending", "/blog", "/services",
]);
const privateGroups = new Set(["admin", "api", "search", "newsletter", "403", "404", "500"]);
const pathname = /^\/(?:[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*){0,2})?$/;

export const trafficEventSchema = z.strictObject({
  event: z.literal("page_view"),
  consent: z.literal("accepted"),
  path: z.string().max(180).regex(pathname),
});

export function trafficRoute(path: string) {
  if (!pathname.test(path) || path.length > 180) return null;
  if (catalogPaths.has(path)) return { type: "catalog" as const };

  const [group, slug, action] = path.slice(1).split("/");
  if (privateGroups.has(group) || group.length > 120) return null;

  if (!slug) return { type: "page" as const, slug: group };
  if (slug.length > 120) return null;

  if (group === "apps" || group === "games") {
    if (action && action !== "download" && action !== "versions") return null;
    return { type: "app" as const, appType: group === "apps" ? "APP" as const : "GAME" as const, slug, action };
  }
  if (action) return null;
  if (group === "category") return { type: "category" as const, slug };
  if (group === "services") return { type: "service" as const, slug };
  if (group === "blog") return { type: "article" as const, slug };
  return null;
}

export function trafficDay(now = new Date()) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}
