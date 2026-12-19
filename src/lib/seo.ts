import type { Metadata } from "next";

export type SeoFields = {
  title?: string | null;
  description?: string | null;
  canonicalUrl?: string | null;
  robots?: string | null;
  ogTitle?: string | null;
  ogDescription?: string | null;
  ogImageUrl?: string | null;
};

type PageContent = {
  title: string;
  excerpt?: string | null;
  description?: string | null;
  featuredImageUrl?: string | null;
  seo?: SeoFields | null;
};

export function siteOrigin() {
  return new URL(process.env.SITE_URL || "http://localhost:3000").origin;
}

export function absoluteUrl(path: string) {
  return new URL(path, siteOrigin()).href;
}

export function safeWebUrl(value: string | null | undefined) {
  if (!value) return undefined;
  try {
    const candidate = new URL(value, siteOrigin());
    const internal = candidate.origin === siteOrigin();
    if ((!internal && candidate.protocol !== "https:") || candidate.username || candidate.password) {
      return undefined;
    }
    return candidate.href;
  } catch {
    return undefined;
  }
}

export function canonicalUrl(path: string, override?: string | null) {
  const local = absoluteUrl(path);
  const candidate = safeWebUrl(override) ?? local;
  const result = new URL(candidate);
  result.hash = "";
  return result.href;
}

function robotsFlags(value?: string | null) {
  const tokens = new Set(value?.toLowerCase().split(/[\s,]+/).filter(Boolean) ?? []);
  return {
    index: !tokens.has("noindex") && !tokens.has("none"),
    follow: !tokens.has("nofollow") && !tokens.has("none"),
    noarchive: tokens.has("noarchive"),
    nosnippet: tokens.has("nosnippet"),
  };
}

export function isCanonicalIndexable(path: string, seo?: SeoFields | null) {
  return robotsFlags(seo?.robots).index && canonicalUrl(path, seo?.canonicalUrl) === absoluteUrl(path);
}

export function pageMetadata(content: PageContent, path: string, options?: { noindex?: boolean; article?: boolean }): Metadata {
  const title = content.seo?.title?.trim() || content.title;
  const description = content.seo?.description?.trim() || content.excerpt || content.description || undefined;
  const canonical = canonicalUrl(path, content.seo?.canonicalUrl);
  const socialTitle = content.seo?.ogTitle?.trim() || title;
  const socialDescription = content.seo?.ogDescription?.trim() || description;
  const image = safeWebUrl(content.seo?.ogImageUrl || content.featuredImageUrl);
  const robots = robotsFlags(content.seo?.robots);
  return {
    title,
    description,
    alternates: { canonical },
    robots: { ...robots, index: options?.noindex === true ? false : robots.index },
    openGraph: {
      title: socialTitle,
      description: socialDescription,
      url: canonical,
      siteName: "Droidfield",
      type: options?.article ? "article" : "website",
      images: image ? [image] : undefined,
    },
    twitter: {
      card: image ? "summary_large_image" : "summary",
      title: socialTitle,
      description: socialDescription,
      images: image ? [image] : undefined,
    },
  };
}

export const buildMetadata = pageMetadata;

export function breadcrumbSchema(items: { title: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.title,
      item: absoluteUrl(item.path),
    })),
  };
}

export function jsonLd(value: unknown) {
  return (JSON.stringify(value) ?? "null").replace(/[<>&\u2028\u2029]/g, (character) => (
    `\\u${character.charCodeAt(0).toString(16).padStart(4, "0")}`
  ));
}

export function published(now = new Date()) {
  return {
    OR: [
      { status: "PUBLISHED" as const, OR: [{ publishedAt: null }, { publishedAt: { lte: now } }] },
      { status: "SCHEDULED" as const, publishedAt: { lte: now } },
    ],
  };
}
