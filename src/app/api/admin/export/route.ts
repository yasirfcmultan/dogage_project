import { AccessError, audit, requirePermission } from "@/lib/access";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const actor = await requirePermission("backup:export");
    const snapshot = await db.$transaction(async (tx) => {
      const [posts, pages, services, categories, tags, homepage, menus, redirects, ads, settings, media] = await Promise.all([
        tx.post.findMany({ select: { id: true, title: true, slug: true, excerpt: true, content: true, byline: true, status: true, publishedAt: true, featuredImageUrl: true, seo: true, tags: true, app: { include: { versions: true, relatedApps: { select: { id: true } } } } } }),
        tx.page.findMany({ include: { seo: true } }), tx.service.findMany({ include: { seo: true } }),
        tx.category.findMany({ include: { seo: true } }), tx.tag.findMany(), tx.homepageSection.findMany(),
        tx.navigationMenu.findMany({ include: { items: true } }), tx.redirect.findMany(), tx.advertisement.findMany(),
        tx.siteSetting.findMany(), tx.media.findMany({ select: { id: true, url: true, fileName: true, contentType: true, alt: true, width: true, height: true } }),
      ]);
      await audit(actor, "catalog.export", "Site", undefined, { posts: posts.length }, tx);
      return { posts, pages, services, categories, tags, homepage, menus, redirects, ads, settings, media };
    }, { isolationLevel: "RepeatableRead" });
    const body = JSON.stringify({ schemaVersion: 1, exportedAt: new Date(), ...snapshot }, (_key, value) => typeof value === "bigint" ? value.toString() : value, 2);
    return new Response(body, { headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="droidfield-catalog-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    } });
  } catch (error) {
    const status = error instanceof AccessError ? error.status : 500;
    return new Response(null, { status, headers: { "Cache-Control": "no-store" } });
  }
}
