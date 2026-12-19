import { db } from "@/lib/db";
import { absoluteUrl, isCanonicalIndexable, published, type SeoFields } from "@/lib/seo";

export const sitemapSections = ["apps", "games", "blog", "pages", "categories"] as const;
type Section = (typeof sitemapSections)[number];
type SitemapEntry = { path: string; seo?: SeoFields | null; modified?: Date };
const chunkSize = 10_000;
const staticPaths = [
  "/", "/apps", "/games", "/categories", "/latest-updates", "/popular-apps",
  "/popular-games", "/upcoming", "/trending", "/services", "/blog",
];
const listingSlugs = staticPaths.slice(1).map((path) => path.slice(1));
const generatedPageSlugs = [...listingSlugs, "search", "admin", "api", "403", "500", "sitemaps"];
const xmlHeader = '<?xml version="1.0" encoding="UTF-8"?>';
const namespace = "http://www.sitemaps.org/schemas/sitemap/0.9";
const xmlEntities: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" };

function escapeXml(value: string) {
  return value.replace(/[&<>"']/g, (character) => xmlEntities[character]);
}

function sectionFile(section: Section, page: number) {
  return `/sitemaps/${section}${page > 1 ? `-${page}` : ""}.xml`;
}

export function xmlResponse(xml: string) {
  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=300, stale-while-revalidate=600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

async function sectionCount(section: Section, now: Date) {
  const visible = published(now);
  switch (section) {
    case "apps":
    case "games":
      return db.post.count({ where: { ...visible, app: { is: { type: section === "apps" ? "APP" : "GAME" } } } });
    case "blog":
      return db.post.count({ where: { ...visible, app: { is: null } } });
    case "categories":
      return db.category.count();
    case "pages": {
      const [pageCount, serviceCount] = await Promise.all([
        db.page.count({ where: { ...visible, slug: { notIn: generatedPageSlugs } } }),
        db.service.count({ where: visible }),
      ]);
      return staticPaths.length + pageCount + serviceCount;
    }
  }
}

async function getEntries(section: Section, page: number, now: Date): Promise<SitemapEntry[]> {
  const skip = (page - 1) * chunkSize;
  const visible = published(now);
  if (section === "apps" || section === "games" || section === "blog") {
    const app = section === "blog" ? { is: null } : { is: { type: section === "apps" ? "APP" as const : "GAME" as const } };
    const posts = await db.post.findMany({
      where: { ...visible, app },
      orderBy: { id: "asc" },
      skip,
      take: chunkSize,
      select: { slug: true, seo: true, updatedAt: true, app: { select: { releaseUpdatedAt: true } } },
    });
    return posts.map((post) => ({
      path: `/${section}/${post.slug}`,
      seo: post.seo,
      modified: new Date(Math.max(post.updatedAt.getTime(), post.app?.releaseUpdatedAt?.getTime() ?? 0)),
    }));
  }

  if (section === "categories") {
    const categories = await db.category.findMany({
      orderBy: { id: "asc" },
      skip,
      take: chunkSize,
      select: { slug: true, seo: true, updatedAt: true },
    });
    return categories.map((category) => ({ path: `/category/${category.slug}`, seo: category.seo, modified: category.updatedAt }));
  }

  const generatedPaths = staticPaths.slice(skip, skip + chunkSize);
  const generatedMetadata = generatedPaths.length ? await db.page.findMany({
    where: { ...visible, slug: { in: listingSlugs } },
    select: { slug: true, seo: true, updatedAt: true },
  }) : [];
  const metadataBySlug = new Map(generatedMetadata.map((entry) => [entry.slug, entry]));
  const staticEntries = generatedPaths.map((path) => {
    const entry = metadataBySlug.get(path.slice(1));
    return { path, seo: entry?.seo, modified: entry?.updatedAt };
  });
  const pageOffset = Math.max(0, skip - staticPaths.length);
  const pageLimit = chunkSize - staticEntries.length;
  const editablePage = { ...visible, slug: { notIn: generatedPageSlugs } };
  const [pages, pageCount] = await Promise.all([
    db.page.findMany({
      where: editablePage,
      orderBy: { id: "asc" },
      skip: pageOffset,
      take: pageLimit,
      select: { slug: true, seo: true, updatedAt: true },
    }),
    db.page.count({ where: editablePage }),
  ]);
  const serviceOffset = Math.max(0, pageOffset - pageCount);
  const serviceLimit = pageLimit - pages.length;
  const services = serviceLimit > 0 ? await db.service.findMany({
    where: visible,
    orderBy: { id: "asc" },
    skip: serviceOffset,
    take: serviceLimit,
    select: { slug: true, seo: true, updatedAt: true },
  }) : [];
  return [
    ...staticEntries,
    ...pages.map((item) => ({ path: `/${item.slug}`, seo: item.seo, modified: item.updatedAt })),
    ...services.map((item) => ({ path: `/services/${item.slug}`, seo: item.seo, modified: item.updatedAt })),
  ];
}

export async function sitemapIndex() {
  const now = new Date();
  const counts = await Promise.all(sitemapSections.map((section) => sectionCount(section, now)));
  const entries = sitemapSections.flatMap((section, index) => (
    Array.from({ length: Math.max(1, Math.ceil(counts[index] / chunkSize)) }, (_, page) => (
      `<sitemap><loc>${escapeXml(absoluteUrl(sectionFile(section, page + 1)))}</loc></sitemap>`
    ))
  ));
  return `${xmlHeader}\n<sitemapindex xmlns="${namespace}">\n${entries.join("\n")}\n</sitemapindex>`;
}

export async function sitemapPage(fileName: string) {
  const match = /^(apps|games|blog|pages|categories)(?:-([2-9]|[1-9][0-9]{1,3}))?[.]xml$/.exec(fileName);
  if (!match) return null;
  const section = match[1] as Section;
  const page = Number(match[2] || 1);
  const now = new Date();
  if (page > 1 && (page - 1) * chunkSize >= await sectionCount(section, now)) return null;
  const entries = (await getEntries(section, page, now)).filter((entry) => isCanonicalIndexable(entry.path, entry.seo));
  const redirects = await db.redirect.findMany({
    where: { enabled: true, sourcePath: { in: entries.map((entry) => entry.path) } },
    select: { sourcePath: true },
  });
  const redirectedPaths = new Set(redirects.map((item) => item.sourcePath));
  const urls = entries.filter((entry) => !redirectedPaths.has(entry.path)).map((entry) => {
    const modified = entry.modified ? `<lastmod>${entry.modified.toISOString()}</lastmod>` : "";
    return `<url><loc>${escapeXml(absoluteUrl(entry.path))}</loc>${modified}</url>`;
  });
  return `${xmlHeader}\n<urlset xmlns="${namespace}">\n${[...new Set(urls)].join("\n")}\n</urlset>`;
}
