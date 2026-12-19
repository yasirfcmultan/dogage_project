import { db } from "@/lib/db";
import { boundedJson, InputError, requestIsSameOrigin } from "@/lib/http-input";
import { consumeLimit, requestIdentity } from "@/lib/rate-limit";
import { absoluteUrl, canonicalUrl, published } from "@/lib/seo";
import { trafficDay, trafficEventSchema, trafficRoute } from "@/lib/traffic-path";

const noStore = { "Cache-Control": "no-store" };
const selection = { seo: { select: { canonicalUrl: true } } } as const;

async function pageIsPublic(path: string) {
  const route = trafficRoute(path);
  if (!route) return false;
  const redirect = await db.redirect.findUnique({ where: { sourcePath: path }, select: { enabled: true } });
  if (redirect?.enabled) return false;

  const visible = published();
  const matches = (entry: { seo?: { canonicalUrl: string } | null } | null) => (
    entry !== null && canonicalUrl(path, entry.seo?.canonicalUrl) === absoluteUrl(path)
  );

  switch (route.type) {
    case "catalog": {
      if (path === "/") return true;
      const entry = await db.page.findFirst({ where: { slug: path.slice(1), ...visible }, select: selection });
      return !entry || matches(entry);
    }
    case "page":
      return matches(await db.page.findFirst({ where: { slug: route.slug, ...visible }, select: selection }));
    case "category":
      return matches(await db.category.findUnique({ where: { slug: route.slug }, select: selection }));
    case "service":
      return matches(await db.service.findFirst({ where: { slug: route.slug, ...visible }, select: selection }));
    case "article":
      return matches(await db.post.findFirst({ where: { slug: route.slug, app: null, ...visible }, select: selection }));
    case "app": {
      const post = await db.post.findFirst({ where: { slug: route.slug, ...visible, app: { is: { type: route.appType } } }, select: selection });
      return route.action ? post !== null : matches(post);
    }
  }
}

export async function POST(request: Request) {
  if (!requestIsSameOrigin(request)) return new Response(null, { status: 403, headers: noStore });
  const identity = requestIdentity(request.headers);
  try {
    const allowed = await consumeLimit("page-view", identity, identity === "shared" ? 1_200 : 180, 60_000);
    if (!allowed) return new Response(null, { status: 429, headers: { ...noStore, "Retry-After": "60" } });

    const result = trafficEventSchema.safeParse(await boundedJson(request, 512));
    if (!result.success) return new Response(null, { status: 422, headers: noStore });
    const enabled = await db.siteSetting.findUnique({ where: { key: "firstPartyAnalytics" }, select: { value: true } });
    if (enabled?.value !== true || !await pageIsPublic(result.data.path)) {
      return new Response(null, { status: 204, headers: noStore });
    }

    const day = trafficDay();
    const { path } = result.data;
    await db.trafficDaily.upsert({
      where: { day_path: { day, path } },
      create: { day, path },
      update: { views: { increment: 1 } },
    });
    return new Response(null, { status: 204, headers: noStore });
  } catch (error) {
    return new Response(null, { status: error instanceof InputError ? error.status : 503, headers: noStore });
  }
}
