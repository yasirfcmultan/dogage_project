import {
  AudioLines, BookOpen, Camera, Compass, Gamepad2, LayoutGrid, Puzzle, Rocket,
  ShieldCheck, Smartphone, Sparkles, Swords, Zap,
} from "lucide-react";
import Link from "next/link";
import Image, { type ImageProps } from "next/image";
import type { ReactNode } from "react";
import type { Category } from "@prisma/client";
import { appHref, publicImage, type CardApp } from "@/lib/site";

const categoryIcons = {
  action: Swords,
  adventure: Compass,
  arcade: Gamepad2,
  audio: AudioLines,
  education: BookOpen,
  entertainment: Sparkles,
  games: Gamepad2,
  media: AudioLines,
  music: AudioLines,
  photography: Camera,
  photo: Camera,
  productivity: Zap,
  puzzle: Puzzle,
  security: ShieldCheck,
  strategy: Rocket,
  tools: Smartphone,
};

const colorSwatches = ["#c2f45a", "#bcadfd", "#ffad8f", "#76dbc4", "#95c5ff", "#f5adcc"];

export function categoryColor(color: string | null | undefined, name: string) {
  if (color && /^#[a-f\d]{6}$/i.test(color)) return color;
  return colorSwatches[(name.charCodeAt(0) || 0) % colorSwatches.length];
}

function CategoryIcon({ slug, icon, size = 25 }: { slug: string; icon?: string | null; size?: number }) {
  const Icon = categoryIcons[(icon || slug) as keyof typeof categoryIcons] || categoryIcons[slug as keyof typeof categoryIcons] || LayoutGrid;
  return <Icon size={size} strokeWidth={1.7} aria-hidden="true" />;
}

export type CardCategory = Pick<Category, "name" | "slug" | "color" | "icon"> & { description?: string | null };

export function SiteImage({ src, alt, ...props }: Omit<ImageProps, "src"> & { src: string }) {
  return <Image {...props} src={src} alt={alt} unoptimized={src.startsWith("https:")} />;
}

export function CategoryCard({ category, showDescription = false }: { category: CardCategory; showDescription?: boolean }) {
  return <Link href={`/category/${category.slug}`} className="category-card">
    <span className="category-symbol" style={{ "--item-color": categoryColor(category.color, category.name) } as React.CSSProperties}>
      <CategoryIcon slug={category.slug} icon={category.icon} />
    </span>
    <span className="category-card-copy"><strong>{category.name}</strong>
      {showDescription && category.description && <span>{category.description}</span>}
    </span>
  </Link>;
}

export function AppIcon({ app, size = 48 }: {
  app: { iconUrl: string | null; name: string; type: string; category?: CardCategory | null };
  size?: number;
}) {
  const source = publicImage(app.iconUrl);
  return <span className="catalog-icon" style={{
    "--icon-size": `${size}px`, "--item-color": categoryColor(app.category?.color, app.name),
  } as React.CSSProperties}>
    {source
      ? <SiteImage src={source} alt="" width={size} height={size} loading="lazy" />
      : app.category ? <CategoryIcon slug={app.category.slug} icon={app.category.icon} size={Math.round(size / 2)} />
        : app.type === "GAME" ? <Gamepad2 size={Math.round(size / 2)} aria-hidden="true" />
          : <Smartphone size={Math.round(size / 2)} aria-hidden="true" />}
  </span>;
}

export function AppCard({ app, featured = false }: { app: CardApp; featured?: boolean }) {
  const cover = publicImage(app.post.featuredImageUrl);
  const version = app.versions[0]?.version;
  return <Link href={appHref(app)} className={featured ? "app-card featured-card" : "app-card"} data-app-type={app.type.toLowerCase()}>
    {featured && <span className="featured-cover" style={{ "--item-color": categoryColor(app.category?.color, app.name) } as React.CSSProperties}>
      {cover ? <SiteImage src={cover} width={480} height={240} alt="" loading="lazy" />
        : <span className="featured-art" aria-hidden="true"><AppIcon app={app} size={70} /></span>}
    </span>}
    <span className="app-card-inner">
      <AppIcon app={app} />
      <span className="app-card-copy">
        <strong>{app.name}</strong>
        <small>{app.category?.name ?? (app.type === "GAME" ? "Android game" : "Android app")}{version ? ` · ${version}` : ""}</small>
      </span>
    </span>
  </Link>;
}

export function EmptyState({ title, children, link }: { title: string; children?: ReactNode; link?: { title: string; href: string } }) {
  return <div className="empty-state">
    <span className="empty-symbol"><Compass size={24} aria-hidden="true" /></span>
    <strong>{title}</strong>
    {children && <p>{children}</p>}
    {link && <Link href={link.href} className="button secondary">{link.title}</Link>}
  </div>;
}

export function SkeletonGrid({ amount = 6 }: { amount?: number }) {
  return <div className="app-grid" aria-hidden="true">{Array.from({ length: amount }, (_, index) => (
    <div className="app-card skeleton-card" key={index}><i /><i /></div>
  ))}</div>;
}
