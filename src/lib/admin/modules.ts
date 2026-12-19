import type { PermissionKey } from "@/lib/access";

export const modules = {
  posts: ["All posts", "catalog:edit", "Content"],
  apps: ["Manage apps", "catalog:edit", "Content"],
  games: ["Manage games", "catalog:edit", "Content"],
  blog: ["Blog management", "catalog:edit", "Content"],
  services: ["Service pages", "catalog:publish", "Content"],
  pages: ["Static pages", "catalog:publish", "Content"],
  categories: ["Categories", "catalog:publish", "Content"],
  tags: ["Tags", "catalog:publish", "Content"],
  media: ["Media library", "catalog:edit", "Content"],
  versions: ["Version manager", "catalog:publish", "Distribution"],
  downloads: ["Download manager", "downloads:manage", "Distribution"],
  reviews: ["Comments & reviews", "moderation:manage", "Moderation"],
  "app-requests": ["App requests", "moderation:manage", "Moderation"],
  "contact-submissions": ["Contact submissions", "moderation:manage", "Moderation"],
  "issue-reports": ["Issue reports", "moderation:manage", "Moderation"],
  newsletters: ["Newsletter subscriptions", "moderation:manage", "Moderation"],
  seo: ["SEO manager", "seo:manage", "Search & tracking"],
  redirects: ["Redirect manager", "seo:manage", "Search & tracking"],
  "not-found": ["404 monitor", "seo:manage", "Search & tracking"],
  analytics: ["Analytics", "analytics:view", "Search & tracking"],
  advertisements: ["Advertisement manager", "settings:manage", "Website"],
  homepage: ["Homepage builder", "settings:manage", "Website"],
  header: ["Header builder", "settings:manage", "Website"],
  footer: ["Footer builder", "settings:manage", "Website"],
  menus: ["Menu builder", "settings:manage", "Website"],
  theme: ["Theme settings", "settings:manage", "Website"],
  security: ["Security settings", "settings:manage", "Administration"],
  users: ["User management", "users:manage", "Administration"],
  audit: ["Audit logs", "audit:view", "Administration"],
  backups: ["Backup & export", "backup:export", "Administration"],
} as const satisfies Record<string, readonly [string, PermissionKey, string]>;

export type Module = keyof typeof modules;
export function isModule(value: string): value is Module {
  return Object.hasOwn(modules, value);
}
