import { ArrowUpRight, Blocks, Compass, Gamepad2, Mail, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { getHomeSections, homeApps, isWebsiteUrl, published } from "@/lib/site";
import { Carousel } from "./carousel";
import { LiveSearch } from "./navigation";
import { PublicForm } from "./public-form";
import { AppCard, CategoryCard, EmptyState, SiteImage, SkeletonGrid } from "./visuals";
import { ArticleCard } from "./editorial";

type Section = Awaited<ReturnType<typeof getHomeSections>>[number];

const sectionLinks: Partial<Record<Section["type"], { label: string; href: string }>> = {
  FEATURED: { label: "Explore catalog", href: "/search" },
  CATEGORIES: { label: "All categories", href: "/categories" },
  TRENDING_APPS: { label: "Popular apps", href: "/popular-apps" },
  TRENDING_GAMES: { label: "Popular games", href: "/popular-games" },
  EDITORS_CHOICE: { label: "Browse catalog", href: "/search" },
  LATEST_APPS: { label: "All apps", href: "/apps" },
  LATEST_GAMES: { label: "All games", href: "/games" },
  UPDATED_APPS: { label: "Latest updates", href: "/latest-updates?type=APP" },
  UPDATED_GAMES: { label: "Latest updates", href: "/latest-updates?type=GAME" },
  UPCOMING: { label: "Upcoming releases", href: "/upcoming" },
  RECOMMENDED: { label: "Explore catalog", href: "/search" },
  BLOG: { label: "All articles", href: "/blog" },
  SERVICES: { label: "All services", href: "/services" },
};

function settings(section: Section) {
  return section.settings && typeof section.settings === "object" && !Array.isArray(section.settings)
    ? section.settings : {};
}

function settingText(values: Prisma.JsonObject, key: string) {
  const value = values[key];
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function SectionHeading({ section }: { section: Section }) {
  const configuration = settings(section);
  const button = sectionLinks[section.type];
  const label = settingText(configuration, "linkLabel") ?? button?.label;
  const url = isWebsiteUrl(configuration.linkUrl) ? configuration.linkUrl : button?.href;
  return <header className="section-heading">
    <div>
      <h2 id={`section-${section.id}`}>{section.title}</h2>
      {section.description && <p>{section.description}</p>}
    </div>
    {url && label && <Link href={url} className="text-link">{label}</Link>}
  </header>;
}

function Hero({ section }: { section: Section }) {
  const values = settings(section);
  const eyebrow = settingText(values, "eyebrow");
  const primary = settingText(values, "primaryLabel");
  const secondary = settingText(values, "secondaryLabel");
  const image = isWebsiteUrl(values.imageUrl) ? values.imageUrl : undefined;
  const [headline, ...accentLines] = section.title.split("\n");
  return <section className="site-hero" aria-labelledby={`section-${section.id}`}>
    <div className="hero-visual" aria-hidden="true">
      <div className="hero-orbit"><SmartphoneMotif /></div>
      {image && <SiteImage src={image} alt="" fill priority fetchPriority="high" sizes="(max-width: 700px) 100vw, 1256px" />}
    </div>
    <div className="hero-copy">
      {eyebrow && <p className="hero-eyebrow"><span />{eyebrow}</p>}
      <h1 id={`section-${section.id}`}>{headline}{accentLines.length > 0 && <span>{accentLines.join(" ")}</span>}</h1>
      {section.description && <p className="hero-lead">{section.description}</p>}
      <div className="hero-actions">
        {primary && isWebsiteUrl(values.primaryHref) && <Link href={values.primaryHref} className="button primary"><Blocks size={17} />{primary}</Link>}
        {secondary && isWebsiteUrl(values.secondaryHref) && <Link href={values.secondaryHref} className="button hero-secondary"><Gamepad2 size={19} />{secondary}</Link>}
      </div>
    </div>
  </section>;
}

function SmartphoneMotif() {
  return <div className="motif-phone">
    {Array.from({ length: 12 }, (_, index) => <span key={index} />)}
  </div>;
}

async function HomeSection({ section }: { section: Section }) {
  const take = Math.max(1, Math.min(section.limit, 24));
  const values = settings(section);
  const label = `section-${section.id}`;
  if (section.type === "HERO") return <Hero section={section} />;
  if (section.type === "NEWSLETTER") return <section className="newsletter-banner" aria-labelledby={label}>
    <div className="newsletter-decoration"><Mail size={25} aria-hidden="true" /></div>
    <div><h2 id={label}>{section.title}</h2>{section.description && <p>{section.description}</p>}</div>
    <div>
      <PublicForm kind="newsletter" /><Link className="newsletter-privacy" href="/privacy-policy">How we handle your email</Link>
    </div>
  </section>;
  if (section.type === "ADVERTISEMENT") {
    const placement = settingText(values, "placement") ?? "homepage";
    const ads = await db.advertisement.findMany({ where: { placement, enabled: true }, take, orderBy: { id: "asc" } });
    const active = ads.filter((ad) => isWebsiteUrl(ad.url));
    if (!active.length) return null;
    return <aside className="home-section advertisement" aria-label="Advertisements">
      <SectionHeading section={section} />
      {active.map((ad) => <a key={ad.id} href={ad.url} rel="sponsored noopener" className="advertisement-link">
        {isWebsiteUrl(ad.imageUrl) && <SiteImage alt="" src={ad.imageUrl} width={720} height={160} loading="lazy" />}
        <span>{ad.title || ad.name}</span><span className="muted">Advertisement</span>
      </a>)}
    </aside>;
  }
  if (section.type === "CATEGORIES") {
    const categories = await db.category.findMany({ orderBy: { name: "asc" }, take });
    return <section className="home-section" aria-labelledby={label}><SectionHeading section={section} />
      {categories.length ? <div className="category-grid">{categories.map((category) => <CategoryCard key={category.id} category={category} />)}</div>
        : <EmptyState title="Categories are being prepared" />}
    </section>;
  }
  if (section.type === "BLOG") {
    const posts = await db.post.findMany({
      where: { ...published(), app: null }, orderBy: { publishedAt: "desc" }, take,
      select: { id: true, slug: true, title: true, excerpt: true, publishedAt: true, featuredImageUrl: true },
    });
    return <section className="home-section" aria-labelledby={label}><SectionHeading section={section} />
      {posts.length ? <div className="editorial-grid">{posts.map((post) => <ArticleCard key={post.id} article={post} />)}</div>
        : <EmptyState title="New articles will appear here" />}
    </section>;
  }
  if (section.type === "SERVICES") {
    const services = await db.service.findMany({ where: published(), take, orderBy: { title: "asc" } });
    return <section className="home-section" aria-labelledby={label}><SectionHeading section={section} />
      {services.length ? <div className="editorial-grid">{services.map((service) => <Link href={`/services/${service.slug}`} className="editorial-card service-card" key={service.id}>
        <span className="editorial-copy"><ShieldCheck size={21} /><strong>{service.title}</strong>
          {service.excerpt && <span>{service.excerpt}</span>}</span>
        <ArrowUpRight size={18} aria-hidden="true" />
      </Link>)}</div> : <EmptyState title="Service information is being prepared">
        <Link className="text-link" href="/contact-us">Contact the team</Link>
      </EmptyState>}
    </section>;
  }
  const apps = await homeApps(section.type, take);
  const useCarousel = section.type === "FEATURED" || settingText(values, "layout") === "carousel";
  return <section className="home-section" aria-labelledby={label}>
    <SectionHeading section={section} />
    {apps.length ? useCarousel
      ? <Carousel label={section.title}>{apps.map((app) => <AppCard key={app.id} app={app} featured />)}</Carousel>
      : <div className="app-grid">{apps.map((app) => <AppCard key={app.id} app={app} />)}</div>
      : <EmptyState title={section.type === "UPCOMING" ? "No release dates have been announced" : "This collection is being prepared"} />}
  </section>;
}

export async function Homepage({ brand, description }: { brand: string; description: string }) {
  const sections = await getHomeSections();
  const hasHero = sections.some((section) => section.type === "HERO");
  return <div className="container home-content">
    {!hasHero && <header className="page-intro"><h1>{brand}</h1><p>{description}</p></header>}
    {sections.map((section, index) => <div className="home-slot" key={section.id}>
      {section.type === "FEATURED" ? <Suspense fallback={<section aria-label={section.title} aria-busy="true">
        <SectionHeading section={section} /><SkeletonGrid amount={3} />
      </section>}><HomeSection section={section} /></Suspense> : <HomeSection section={section} />}
      {index === 0 && <div className="home-search-row"><span><Compass size={18} /> Browse the catalog</span><LiveSearch /></div>}
    </div>)}
    {!sections.length && <EmptyState title="The catalog is being prepared" link={{ title: "Browse categories", href: "/categories" }} />}
  </div>;
}
