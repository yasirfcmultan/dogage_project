import { db } from "@/lib/db";
import { isCanonicalIndexable, published, siteOrigin } from "@/lib/seo";

function internalHref(href: string) {
  try {
    const origin = siteOrigin();
    const url = new URL(href, origin);
    if (url.origin !== origin) return null;
    return url.pathname.replace(/\/+$/, "") || "/";
  } catch {
    return null;
  }
}

function contentLinks(content: string) {
  return [...content.matchAll(/<a\b[^>]*\shref\s*=\s*(?:"([^"]+)"|'([^']+)')/gi)]
    .map((match) => match[1] || match[2]);
}

export async function findOrphanPages() {
  const visible = published();
  const [pages, serviceContent, posts, menuLinks] = await Promise.all([
    db.page.findMany({
      where: visible,
      select: { slug: true, title: true, content: true, seo: true },
      orderBy: { slug: "asc" },
    }),
    db.service.findMany({ where: visible, select: { content: true } }),
    db.post.findMany({ where: visible, select: { content: true } }),
    db.navigationItem.findMany({ where: { menu: { key: { in: ["header", "footer"] } } }, select: { url: true } }),
  ]);

  // Catalog, service, and article indexes already expose their published entities.
  const linked = new Set(
    [...menuLinks.map(({ url }) => url), ...serviceContent.flatMap(({ content }) => contentLinks(content)),
      ...posts.flatMap(({ content }) => contentLinks(content))]
      .map(internalHref).filter((path): path is string => path !== null),
  );
  const pending = new Map(pages.map((page) => [`/${page.slug}`, page]));
  const queue = [...linked];
  for (let index = 0; index < queue.length; index += 1) {
    const page = pending.get(queue[index]);
    if (!page) continue;
    pending.delete(queue[index]);
    for (const href of contentLinks(page.content)) {
      const path = internalHref(href);
      if (!path || linked.has(path)) continue;
      linked.add(path);
      queue.push(path);
    }
  }
  return [...pending].filter(([path, page]) => isCanonicalIndexable(path, page.seo)).map(([path, { title }]) => ({
    path,
    title,
  }));
}
