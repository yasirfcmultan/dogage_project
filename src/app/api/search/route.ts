import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { consumeLimit, requestIdentity } from "@/lib/rate-limit";
import { published } from "@/lib/seo";

const noCache = { "Cache-Control": "no-store" };
type Suggestion = { title: string; href: string; description: string; kind: "app" | "game" | "category" };

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q")?.trim().replace(/\s+/g, " ") ?? "";
  if (query.length < 2 || query.length > 100) {
    return Response.json({ results: [], items: [], suggestions: [] }, { headers: noCache });
  }

  if (!await consumeLimit("search", requestIdentity(request.headers), 180, 60_000)) {
    return Response.json({ error: "Search is temporarily busy. Try again shortly." }, {
      status: 429, headers: { ...noCache, "Retry-After": "60" },
    });
  }
  const contains = query.replace(/[\\%_]/g, "\\$&");
  const term = { contains, mode: "insensitive" as const };
  const requestedType = searchParams.get("type")?.toUpperCase();
  const type = requestedType === "APP" || requestedType === "GAME" ? requestedType : undefined;
  const category = searchParams.get("category")?.slice(0, 100);
  const android = Number(searchParams.get("android"));
  const sort = searchParams.get("sort");
  const orderBy: Prisma.AppOrderByWithRelationInput[] =
    sort === "alpha" ? [{ name: "asc" }, { id: "asc" }]
      : sort === "updated" ? [{ releaseUpdatedAt: { sort: "desc", nulls: "last" } }, { id: "asc" }]
        : [{ downloadCount: "desc" }, { name: "asc" }, { id: "asc" }];
  const [apps, categories] = await Promise.all([
    db.app.findMany({
      where: {
        type,
        post: published(),
        category: category ? { slug: category } : undefined,
        minAndroidApi: Number.isInteger(android) && android >= 1 && android <= 100 ? { lte: android } : undefined,
        OR: [{ name: term }, { developer: term }, { packageName: term }, { post: { title: term } }, { category: { name: term } }],
      },
      select: { name: true, developer: true, type: true, post: { select: { slug: true, excerpt: true } } },
      orderBy,
      take: 8,
    }),
    db.category.findMany({
      where: { type, name: term, slug: category || undefined },
      select: { name: true, slug: true, description: true, type: true },
      orderBy: { name: "asc" },
      take: 4,
    }),
  ]);
  const entries: Suggestion[] = [
    ...apps.map((app): Suggestion => ({
      title: app.name,
      href: `/${app.type === "APP" ? "apps" : "games"}/${app.post.slug}`,
      kind: app.type === "APP" ? "app" : "game",
      description: (app.developer || app.post.excerpt).slice(0, 180),
    })),
    ...categories.map((item): Suggestion => ({
      title: item.name, href: `/category/${item.slug}`, kind: "category", description: item.description.slice(0, 180),
    })),
  ];
  const startsWithQuery = (item: Suggestion) => Number(item.title.toLowerCase().startsWith(query.toLowerCase()));
  const results = entries.sort((a, b) => startsWithQuery(b) - startsWithQuery(a)).slice(0, 10);
  const suggestions = [...new Set(results.map(({ title }) => title))].slice(0, 5);
  return Response.json({ results, items: results, suggestions }, { headers: noCache });
}
