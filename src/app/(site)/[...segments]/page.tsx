import { cache } from "react";
import { notFound } from "next/navigation";
import { AppDetailView, DownloadView, VersionsView } from "@/components/site/app-detail";
import { CatalogView, CategoriesView, catalogPages } from "@/components/site/catalog";
import { Breadcrumbs, PageIntro, Schema } from "@/components/site/content";
import { ArticleView, BlogView, ContentPageView, ServicesView, ServiceView } from "@/components/site/editorial";
import { PublicForm } from "@/components/site/public-form";
import { db } from "@/lib/db";
import { pageMetadata, safeWebUrl } from "@/lib/seo";
import { appIsPublic, findPublicApp, getSiteSettings, published, type CatalogParams } from "@/lib/site";

type Query = Record<string, string | string[] | undefined>;
type RouteProps = { params: Promise<{ segments: string[] }>; searchParams: Promise<Query> };
const legalPages = {
  "privacy-policy": "Privacy policy",
  "terms-and-conditions": "Terms and conditions",
  dmca: "Copyright and DMCA",
  disclaimer: "Disclaimer",
};
const blogPageSize = 12;

function first(value: string | string[] | undefined) {
  return typeof value === "string" ? value : value?.[0];
}

function isKey<Key extends string>(store: Record<Key, unknown>, key: string): key is Key {
  return Object.hasOwn(store, key);
}

function usablePreview(token: string | undefined) {
  return Boolean(token && /^[A-Za-z0-9_-]{24,128}$/.test(token));
}

const readPage = cache((slug: string) => db.page.findFirst({ where: { slug, ...published() }, include: { seo: true } }));

const resolve = cache(async (key: string, preview?: string) => {
  const [group, slug, extra, ...overflow] = key.split("/");
  if (!group || overflow.length || !/^[a-z0-9-]{1,120}$/.test(group) || (slug && !/^[a-z0-9-]{1,120}$/.test(slug))) return null;
  if (group === "apps" || group === "games") {
    if (slug) {
      if (extra && extra !== "download" && extra !== "versions") return null;
      const app = await findPublicApp(group === "apps" ? "APP" : "GAME", slug, extra ? undefined : preview);
      return app ? { type: "app" as const, app, view: extra, preview: !appIsPublic(app) } : null;
    }
  }
  if (!slug && isKey(catalogPages, group)) return { type: "catalog" as const, name: group, intro: await readPage(group) };
  if (group === "categories" && !slug) return { type: "categories" as const, intro: await readPage(group) };
  if (group === "category" && slug && !extra) {
    const category = await db.category.findUnique({ where: { slug }, include: { seo: true } });
    return category ? { type: "category" as const, category } : null;
  }
  if (group === "blog" && !extra) {
    if (!slug) return { type: "blog" as const, intro: await readPage(group) };
    const post = await db.post.findFirst({
      where: {
        slug, app: null,
        ...(usablePreview(preview)
          ? { OR: [published(), { previewToken: preview, status: { in: ["DRAFT", "SCHEDULED"] } }] }
          : published()),
      },
      include: {
        seo: true, author: { select: { name: true } },
        comments: { where: { status: "APPROVED" }, orderBy: { createdAt: "desc" }, take: 30 },
      },
    });
    const future = post?.publishedAt && post.publishedAt > new Date();
    const privatePost = post?.status === "DRAFT" || (post?.status === "SCHEDULED" && !post.publishedAt) || Boolean(future);
    return post ? { type: "article" as const, post, preview: privatePost } : null;
  }
  if (group === "services" && !extra) {
    if (!slug) return { type: "services" as const, intro: await readPage(group) };
    const service = await db.service.findFirst({ where: { slug, ...published() }, include: { seo: true } });
    return service ? { type: "service" as const, service } : null;
  }
  if (group === "newsletter" && slug === "unsubscribe" && !extra) return { type: "unsubscribe" as const };
  if (!slug) {
    const page = await readPage(group);
    if (page || isKey(legalPages, group)) return { type: "page" as const, page, slug: group, title: page?.title || legalPages[group as keyof typeof legalPages] };
  }
  return null;
});

function readFilters(query: Query): CatalogParams {
  return {
    q: first(query.q)?.trim().slice(0, 100), category: first(query.category)?.slice(0, 100),
    android: first(query.android), version: first(query.version)?.trim().slice(0, 48),
    sort: first(query.sort), type: first(query.type), page: first(query.page),
  };
}

function pageNumber(value?: string) {
  return Math.max(1, Math.min(5000, Math.floor(Number(value) || 1)));
}

function pagedPath(path: string, page: number) {
  return page > 1 ? `${path}?page=${page}` : path;
}

function filtered(query: Query) {
  return Object.entries(readFilters(query)).some(([key, value]) => key !== "page" && Boolean(value));
}

function ExtraSchema({ data }: { data: unknown }) {
  if (!data || typeof data !== "object") return null;
  const entries = Array.isArray(data) ? data : [data];
  return entries.map((entry, index) => entry && typeof entry === "object" && "@type" in entry
    ? <Schema key={index} data={{ "@context": "https://schema.org", ...entry }} /> : null);
}

export async function generateMetadata({ params, searchParams }: RouteProps) {
  const [{ segments }, query] = await Promise.all([params, searchParams]);
  const key = segments.join("/");
  const path = `/${key}`;
  const resource = await resolve(key, first(query.preview));
  if (!resource) notFound();
  switch (resource.type) {
    case "app":
      return resource.view ? pageMetadata({
        title: resource.view === "download" ? `Download ${resource.app.name}` : `${resource.app.name} version history`,
        excerpt: resource.app.post.excerpt,
      }, path, { noindex: resource.view === "download" })
        : pageMetadata(resource.app.post, path, { noindex: resource.preview });
    case "catalog":
      return pageMetadata(resource.intro ?? catalogPages[resource.name], pagedPath(path, pageNumber(first(query.page))), {
        noindex: resource.name === "search" || filtered(query),
      });
    case "category":
      return pageMetadata({ ...resource.category, title: resource.category.name }, pagedPath(path, pageNumber(first(query.page))), { noindex: filtered(query) });
    case "categories":
      return pageMetadata(resource.intro ?? { title: "Categories" }, path);
    case "blog":
      return pageMetadata(resource.intro ?? { title: "Blog" }, pagedPath(path, pageNumber(first(query.page))));
    case "article":
      return pageMetadata(resource.post, path, { article: true, noindex: resource.preview });
    case "services":
      return pageMetadata(resource.intro ?? { title: "Services" }, path);
    case "service":
      return pageMetadata(resource.service, path);
    case "unsubscribe":
      return pageMetadata({ title: "Manage newsletter subscription" }, path, { noindex: true });
    case "page":
      return pageMetadata(resource.page ?? { title: resource.title }, path, { noindex: !resource.page });
  }
}

export default async function PublicRoute({ params, searchParams }: RouteProps) {
  const [{ segments }, query] = await Promise.all([params, searchParams]);
  const key = segments.join("/");
  const path = `/${key}`;
  const resource = await resolve(key, first(query.preview));
  if (!resource) notFound();
  switch (resource.type) {
    case "app":
      if (resource.view === "download") return <DownloadView app={resource.app} error={first(query.error)} />;
      if (resource.view === "versions") return <VersionsView app={resource.app} />;
      return <><AppDetailView app={resource.app} />{!resource.preview && <ExtraSchema data={resource.app.post.seo?.structuredData} />}</>;
    case "catalog": {
      const listing = catalogPages[resource.name];
      return <><CatalogView listing={{ ...listing, title: resource.intro?.title || listing.title, description: resource.intro?.excerpt || listing.description }}
        path={path} params={readFilters(query)} crumbs={[{ title: resource.intro?.seo?.breadcrumbTitle || listing.title, path }]} />
      <ExtraSchema data={resource.intro?.seo?.structuredData} /></>;
    }
    case "category":
      return <><CatalogView listing={{ title: resource.category.name, description: resource.category.description, kind: resource.category.type, category: resource.category.slug }}
        path={path} params={readFilters(query)} crumbs={[{ title: "Categories", path: "/categories" }, { title: resource.category.seo?.breadcrumbTitle || resource.category.name, path }]} />
      <ExtraSchema data={resource.category.seo?.structuredData} /></>;
    case "categories":
      return <><CategoriesView title={resource.intro?.title || "Categories"} description={resource.intro?.excerpt || "Explore Android apps by purpose and games by genre."} />
        <ExtraSchema data={resource.intro?.seo?.structuredData} /></>;
    case "blog": {
      const page = pageNumber(first(query.page));
      const posts = await db.post.findMany({
        where: { ...published(), app: null }, orderBy: [{ publishedAt: "desc" }, { id: "asc" }],
        skip: (page - 1) * blogPageSize, take: blogPageSize + 1,
        select: { slug: true, title: true, excerpt: true, publishedAt: true, featuredImageUrl: true },
      });
      return <><BlogView page={resource.intro} posts={posts.slice(0, blogPageSize)} pageNumber={page} hasNext={posts.length > blogPageSize} />
        <ExtraSchema data={resource.intro?.seo?.structuredData} /></>;
    }
    case "article":
      return <><ArticleView post={resource.post} preview={resource.preview} />{!resource.preview && <ExtraSchema data={resource.post.seo?.structuredData} />}</>;
    case "services": {
      const services = await db.service.findMany({ where: published(), orderBy: { title: "asc" } });
      return <><ServicesView services={services} page={resource.intro} /><ExtraSchema data={resource.intro?.seo?.structuredData} /></>;
    }
    case "service":
      return <><ServiceView service={resource.service} brand={(await getSiteSettings()).name} /><ExtraSchema data={resource.service.seo?.structuredData} /></>;
    case "unsubscribe": {
      const token = first(query.token) ?? "";
      const valid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(token);
      return <div className="container page-content narrow"><Breadcrumbs crumbs={[{ title: "Manage subscription", path }]} />
        <PageIntro title="Manage newsletter subscription" />
        {valid ? <PublicForm kind="unsubscribe" defaults={{ token }} /> : <p>Use the unsubscribe link in your subscription email.</p>}
      </div>;
    }
    case "page":
      return <><ContentPageView page={resource.page} slug={resource.slug} title={resource.title}
        reportUrl={resource.slug === "report-issue" ? safeWebUrl(first(query.url)) : undefined} /><ExtraSchema data={resource.page?.seo?.structuredData} /></>;
  }
}
