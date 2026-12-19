export const permissionTitles = {
  "catalog:edit": "Edit catalog and editorial content",
  "catalog:publish": "Publish and schedule content",
  "downloads:manage": "Manage and authorize downloads",
  "settings:manage": "Manage website settings",
  "seo:manage": "Manage SEO and redirects",
  "users:manage": "Manage staff accounts",
  "moderation:manage": "Moderate reviews and submissions",
  "analytics:view": "View aggregate analytics",
  "audit:view": "View audit activity",
  "backup:export": "Export site records",
} as const;

export type PermissionKey = keyof typeof permissionTitles;
