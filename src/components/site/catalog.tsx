import { Search, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import type { AppType } from "@prisma/client";
import { db } from "@/lib/db";
import { catalogPageSize, queryCatalog, type CatalogParams } from "@/lib/site";
import { Breadcrumbs, PageIntro, Schema, type Crumb } from "./content";
import { AppCard, CategoryCard, EmptyState } from "./visuals";

export const catalogPages = {
  apps: { title: "Android apps", description: "Browse Android tools, creative apps, and utilities for everyday use.", kind: "APP" },
  games: { title: "Android games", description: "Explore Android games by genre, device requirements, and release history.", kind: "GAME" },
  "latest-updates": { title: "Latest updates", description: "See recently updated apps and games, then compare their version notes.", sort: "updated", updatedOnly: true },
  "popular-apps": { title: "Popular Android apps", description: "Explore apps ordered by recorded download activity.", kind: "APP", sort: "popular" },
  "popular-games": { title: "Popular Android games", description: "Browse games ordered by recorded download activity.", kind: "GAME", sort: "popular" },
  trending: { title: "Trending apps and games", description: "See what people are downloading across the Droidfield catalog.", sort: "popular" },
  upcoming: { title: "Upcoming releases", description: "Keep an eye on Android apps and games with announced release information.", upcoming: true },
  search: { title: "Search the catalog", description: "Find apps and games by name, developer, category, or Android compatibility." },
} satisfies Record<string, {
  title: string; description: string; kind?: AppType; sort?: "updated" | "popular" | "new" | "alpha"; upcoming?: boolean; updatedOnly?: boolean;
}>;

export function paginationPath(path: string, params: CatalogParams, page: number) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (key !== "page" && value) query.set(key, value);
  }
  if (page > 1) query.set("page", String(page));
  return query.size ? `${path}?${query}` : path;
}

export function Pagination({ current, total, path, params }: { current: number; total: number; path: string; params: CatalogParams }) {
  const pages = Math.ceil(total / catalogPageSize);
  if (pages <= 1) return null;
  const center = Math.max(1, Math.min(current, pages));
  const numbers = [...new Set([1, center - 1, center, center + 1, pages])].filter((page) => page > 0 && page <= pages).sort((a, b) => a - b);
  return <nav className="pagination" aria-label="Results pages">
    {current > 1 && <Link href={paginationPath(path, params, Math.min(current - 1, pages))}>Previous</Link>}
    {numbers.map((page) => <Link key={page} aria-current={page === current ? "page" : undefined}
      href={paginationPath(path, params, page)}>{page}</Link>)}
    {current < pages && <Link href={paginationPath(path, params, current + 1)}>Next</Link>}
  </nav>;
}

const androidReleases = [
  { label: "Android 16", value: 36 }, { label: "Android 15", value: 35 }, { label: "Android 14", value: 34 },
  { label: "Android 13", value: 33 }, { label: "Android 12L", value: 32 }, { label: "Android 12", value: 31 },
  { label: "Android 11", value: 30 }, { label: "Android 10", value: 29 }, { label: "Android 9", value: 28 },
  { label: "Android 8.1", value: 27 }, { label: "Android 8", value: 26 }, { label: "Android 7.1", value: 25 },
  { label: "Android 7", value: 24 }, { label: "Android 6", value: 23 },
];

type Listing = {
  title: string; description?: string | null; kind?: AppType; category?: string;
  upcoming?: boolean; updatedOnly?: boolean; sort?: "updated" | "popular" | "new" | "alpha";
};

export async function CatalogView({ listing, params, path, crumbs }: { listing: Listing; params: CatalogParams; path: string; crumbs: Crumb[] }) {
  const data = await queryCatalog(params, listing);
  const term = params.q?.toLowerCase();
  const categories = path === "/search" && term ? data.categories.filter((item) =>
    item.name.toLowerCase().includes(term) && (!params.category || item.slug === params.category)) : [];
  return <div className="container page-content">
    <Breadcrumbs crumbs={crumbs} />
    <PageIntro title={listing.title} description={listing.description} />
    <Schema data={{ "@context": "https://schema.org", "@type": "CollectionPage", name: listing.title, description: listing.description ?? undefined }} />
    <div className="catalog-layout">
      <aside className="catalog-filters" aria-label="Catalog filters">
        <form action={path} className="filter-form">
          <h2><SlidersHorizontal size={17} /> Filters</h2>
          <label htmlFor="catalog-q">Search</label>
          <div className="filter-search"><Search size={16} /><input id="catalog-q" name="q" type="search" defaultValue={params.q} placeholder="Name or developer" maxLength={100} /></div>
          {!listing.kind && <><label htmlFor="catalog-type">Type</label>
            <select name="type" id="catalog-type" defaultValue={params.type ?? ""}>
              <option value="">Apps and games</option><option value="APP">Apps</option><option value="GAME">Games</option>
            </select></>}
          {!listing.category && <><label htmlFor="catalog-category">Category</label>
            <select name="category" id="catalog-category" defaultValue={params.category ?? ""}>
              <option value="">Any category</option>{data.categories.map((category) => <option value={category.slug} key={category.id}>{category.name}</option>)}
            </select></>}
          <label htmlFor="catalog-android">Android compatibility</label>
          <select name="android" id="catalog-android" defaultValue={params.android ?? ""}>
            <option value="">Any version</option>{androidReleases.map((release) => <option value={release.value} key={release.value}>{release.label}</option>)}
          </select>
          <label htmlFor="catalog-version">Latest app version</label>
          <input id="catalog-version" name="version" defaultValue={params.version} maxLength={48} placeholder="Version number" />
          <label htmlFor="catalog-sort">Sort by</label>
          <select name="sort" id="catalog-sort" defaultValue={params.sort ?? listing.sort ?? "updated"}>
            <option value="updated">Latest update</option><option value="new">Recently added</option>
            <option value="popular">Popularity</option><option value="alpha">Alphabetical</option>
          </select>
          <button className="button primary" type="submit">Apply filters</button>
          {Object.values(params).some(Boolean) && <Link href={path} className="text-link">Clear filters</Link>}
        </form>
      </aside>
      <section className="catalog-results" aria-labelledby="results-heading">
        {categories.length > 0 && <div className="category-matches">
          <h2>Matching categories</h2>
          <div className="tag-list">{categories.map((category) => <Link href={`/category/${category.slug}`} key={category.id}>{category.name}</Link>)}</div>
        </div>}
        <div className="results-heading">
          <h2 id="results-heading">{params.q ? `Results for “${params.q}”` : "Catalog results"}</h2>
          <span>{data.total} {data.total === 1 ? "result" : "results"}</span>
        </div>
        {data.apps.length ? <div className="app-grid catalog-grid" role="list">{data.apps.map((app) => <div key={app.id} role="listitem"><AppCard app={app} /></div>)}</div>
          : <EmptyState title={data.total ? "This page has no results" : "No matching apps or games"} link={Object.values(params).some(Boolean) ? { title: "Clear filters", href: path } : undefined}>
            {params.q ? "Try a different name, developer, or category." : "Check a different collection or come back as new entries are published."}
          </EmptyState>}
        <Pagination current={data.page} total={data.total} path={path} params={params} />
      </section>
    </div>
  </div>;
}

export async function CategoriesView({ title, description }: { title: string; description?: string | null }) {
  const categories = await db.category.findMany({ orderBy: [{ type: "asc" }, { name: "asc" }] });
  return <div className="container page-content">
    <Breadcrumbs crumbs={[{ title, path: "/categories" }]} />
    <PageIntro title={title} description={description} />
    {categories.length ? (["APP", "GAME"] as const).map((type) => {
      const group = categories.filter((category) => category.type === type);
      if (!group.length) return null;
      return <section className="home-section" key={type} aria-labelledby={`categories-${type}`}>
        <header className="section-heading"><h2 id={`categories-${type}`}>{type === "APP" ? "App categories" : "Game categories"}</h2></header>
        <div className="category-grid expanded">{group.map((category) => <CategoryCard key={category.id} category={category} showDescription />)}</div>
      </section>;
    }) : <EmptyState title="Categories are being prepared" />}
  </div>;
}
