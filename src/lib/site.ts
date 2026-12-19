import type { Prisma, AppType } from "@prisma/client";
import { cache } from "react";
import { db } from "@/lib/db";
import { published } from "@/lib/seo";

export { published };

export const isWebsiteUrl = (value: unknown): value is string => {
  if (typeof value !== "string") return false;
  if (value.startsWith("/") && !value.startsWith("//") && !value.includes("\\")) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
};

export const getSiteSettings = cache(async () => {
  const entries = await db.siteSetting.findMany();
  const settings = Object.fromEntries(entries.map(({ key, value }) => [key, value]));
  const string = (key: string, fallback: string) => {
    const value = settings[key];
    return typeof value === "string" && value.trim() ? value : fallback;
  };
  const accent = string("accentColor", "");
  return {
    name: string("siteName", "Droidfield"),
    tagline: string("siteTagline", "Android discovery"),
    description: string("siteDescription", "Discover Android apps, games and guides."),
    logo: isWebsiteUrl(settings.logoUrl) ? settings.logoUrl : undefined,
    accent: /^#[a-f\d]{6}$/i.test(accent) ? accent : undefined,
    contactEmail: string("contactEmail", ""),
    raw: settings,
  };
});

export type MenuLink = { id: string; title: string; url: string; children: MenuLink[] };

export const getPublicNavigation = cache(async () => {
  const settings = await getSiteSettings();
  const headerKey = typeof settings.raw.headerMenuKey === "string" ? settings.raw.headerMenuKey : "header";
  const footerKey = typeof settings.raw.footerMenuKey === "string" ? settings.raw.footerMenuKey : "footer";
  const menus = await db.navigationMenu.findMany({
    where: { key: { in: [headerKey, footerKey] } },
    include: { items: { orderBy: [{ position: "asc" }, { id: "asc" }] } },
  });
  const getLinks = (key: string): MenuLink[] => {
    const items = (menus.find((menu) => menu.key === key)?.items ?? []).filter((item) => isWebsiteUrl(item.url));
    return items.filter((item) => item.parentId === null).map((item) => ({
      id: item.id,
      title: item.title,
      url: item.url,
      children: items.filter((child) => child.parentId === item.id)
        .map((child) => ({ id: child.id, title: child.title, url: child.url, children: [] })),
    }));
  };
  return { header: getLinks(headerKey), footer: getLinks(footerKey) };
});

export const appCardInclude = {
  post: { select: { title: true, slug: true, excerpt: true, featuredImageUrl: true, publishedAt: true } },
  category: { select: { name: true, slug: true, color: true, icon: true } },
  versions: { orderBy: { releasedAt: "desc" }, take: 1, select: { version: true } },
} satisfies Prisma.AppInclude;

export type CardApp = Prisma.AppGetPayload<{ include: typeof appCardInclude }>;

export const appDetailInclude = {
  post: { include: {
    seo: true, author: { select: { name: true } }, tags: true,
    comments: { where: { status: "APPROVED" }, orderBy: { createdAt: "desc" }, take: 30 },
  } },
  category: { include: { seo: true } },
  versions: { orderBy: { releasedAt: "desc" }, include: { downloads: true } },
  reviews: { where: { status: "APPROVED" }, orderBy: { createdAt: "desc" }, take: 24 },
} satisfies Prisma.AppInclude;

export type AppDetail = Prisma.AppGetPayload<{ include: typeof appDetailInclude }>;

export const appHref = (app: Pick<CardApp, "type" | "post">) =>
  `/${app.type === "GAME" ? "games" : "apps"}/${app.post.slug}`;

export const findPublicApp = cache(async (type: AppType, slug: string, preview?: string) => {
  const visibility: Prisma.PostWhereInput = preview && /^[A-Za-z0-9_-]{24,128}$/.test(preview)
    ? { OR: [published(), { previewToken: preview, status: { in: ["DRAFT", "SCHEDULED"] } }] }
    : published();
  return db.app.findFirst({ where: { type, post: { slug, ...visibility } }, include: appDetailInclude });
});

export function appIsPublic(app: AppDetail) {
  const { status, publishedAt } = app.post;
  return (status === "PUBLISHED" && (!publishedAt || publishedAt <= new Date()))
    || (status === "SCHEDULED" && Boolean(publishedAt && publishedAt <= new Date()));
}

export const catalogPageSize = 18;

export type CatalogParams = {
  q?: string;
  category?: string;
  android?: string;
  version?: string;
  sort?: string;
  type?: string;
  page?: string;
};

type CatalogOptions = {
  kind?: AppType;
  category?: string;
  upcoming?: boolean;
  updatedOnly?: boolean;
  sort?: "alpha" | "popular" | "updated" | "new";
};

export async function queryCatalog(params: CatalogParams, options: CatalogOptions = {}) {
  const kind = options.kind ?? (params.type === "APP" || params.type === "GAME" ? params.type : undefined);
  const term = params.q?.trim().slice(0, 100).replace(/[\\%_]/g, "\\$&");
  const category = options.category ?? params.category;
  const api = Number(params.android);
  const page = Math.max(1, Math.min(5000, Math.floor(Number(params.page) || 1)));
  const sort = ["alpha", "popular", "updated", "new"].find((value) => value === params.sort) ?? options.sort;
  const where: Prisma.AppWhereInput = {
    post: published(),
    ...(kind && { type: kind }),
    ...(options.upcoming !== undefined && { upcoming: options.upcoming }),
    ...(options.updatedOnly && { releaseUpdatedAt: { not: null } }),
    ...(category && { category: { slug: category.slice(0, 100) } }),
    ...(Number.isInteger(api) && api >= 1 && api <= 100 && {
      minAndroidApi: { lte: api },
    }),
    ...(term && {
      OR: [
        { name: { contains: term, mode: "insensitive" } },
        { developer: { contains: term, mode: "insensitive" } },
        { packageName: { contains: term, mode: "insensitive" } },
        { post: { title: { contains: term, mode: "insensitive" } } },
        { post: { tags: { some: { name: { contains: term, mode: "insensitive" } } } } },
        { category: { name: { contains: term, mode: "insensitive" } } },
      ],
    }),
  };
  const orderBy: Prisma.AppOrderByWithRelationInput[] = sort === "alpha"
    ? [{ name: "asc" }, { id: "asc" }]
    : sort === "popular"
      ? [{ downloadCount: "desc" }, { releaseUpdatedAt: { sort: "desc", nulls: "last" } }, { id: "asc" }]
      : sort === "new"
        ? [{ post: { publishedAt: "desc" } }, { id: "asc" }]
        : [{ releaseUpdatedAt: { sort: "desc", nulls: "last" } }, { post: { publishedAt: "desc" } }, { id: "asc" }];
  if (params.version?.trim()) {
    const version = params.version.trim().slice(0, 48);
    const latest = await db.$queryRaw<Array<{ appId: string }>>`
      SELECT "appId"
      FROM (
        SELECT DISTINCT ON ("appId") "appId", "version"
        FROM "AppVersion"
        ORDER BY "appId", "releasedAt" DESC, "id" DESC
      ) AS latest
      WHERE lower("version") = lower(${version})
    `;
    where.id = { in: latest.map(({ appId }) => appId) };
  }
  const [total, apps, categories] = await Promise.all([
    db.app.count({ where }),
    db.app.findMany({ where, orderBy, include: appCardInclude, skip: (page - 1) * catalogPageSize, take: catalogPageSize }),
    db.category.findMany({ where: kind ? { type: kind } : {}, orderBy: { name: "asc" } }),
  ]);
  return { total, apps, categories, page };
}

export const getHomeSections = cache(() => db.homepageSection.findMany({
  where: { enabled: true }, orderBy: [{ position: "asc" }, { id: "asc" }],
}));

export async function homeApps(type: string, take: number) {
  const where: Prisma.AppWhereInput = { post: published() };
  if (type.endsWith("_APPS")) where.type = "APP";
  if (type.endsWith("_GAMES")) where.type = "GAME";
  where.upcoming = type === "UPCOMING";
  if (type === "FEATURED") where.featured = true;
  if (type === "EDITORS_CHOICE") where.editorsChoice = true;
  if (type === "RECOMMENDED") where.recommended = true;
  if (type.startsWith("TRENDING")) where.downloadCount = { gt: 0 };
  if (type.startsWith("UPDATED")) where.releaseUpdatedAt = { not: null };
  const orderBy: Prisma.AppOrderByWithRelationInput[] = type.startsWith("TRENDING")
    ? [{ downloadCount: "desc" }, { releaseUpdatedAt: { sort: "desc", nulls: "last" } }]
    : type.startsWith("LATEST")
      ? [{ post: { publishedAt: "desc" } }]
      : type === "UPCOMING"
        ? [{ releaseDate: { sort: "asc", nulls: "last" } }]
        : [{ releaseUpdatedAt: { sort: "desc", nulls: "last" } }, { post: { publishedAt: "desc" } }];
  return db.app.findMany({ where, orderBy, include: appCardInclude, take });
}

export function formatDate(date: Date | null | undefined) {
  return date ? new Intl.DateTimeFormat("en", { dateStyle: "medium", timeZone: "UTC" }).format(date) : undefined;
}

export function formatBytes(size: bigint | number | null | undefined) {
  if (size == null) return undefined;
  if (size < 1024) return `${size} B`;
  const number = Number(size);
  return number < 1048576 ? `${(number / 1024).toFixed(1)} KB` : `${(number / 1048576).toFixed(1)} MB`;
}

export function readFaqs(value: unknown): Array<{ question: string; answer: string }> {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => !item || typeof item !== "object" ? [] :
    typeof item.question === "string" && typeof item.answer === "string" ? [{ question: item.question, answer: item.answer }] : []);
}

export function publicImage(value: string | null | undefined) {
  return isWebsiteUrl(value) ? value : undefined;
}
