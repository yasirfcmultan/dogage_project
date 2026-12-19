# Droidfield database

PostgreSQL holds catalog, publication, website configuration, submissions, and audit records. The Prisma client reads this schema from `prisma/schema.prisma`. SQL migrations create the tables and add integrity checks and search indexes.

## Models

| Model | Purpose and relationships |
| --- | --- |
| `User` | Staff account with normalized unique email, bcrypt password digest, active flag, and session revocation version. References one role. |
| `Role` | Administrator, Editor, or Contributor. References a set of permissions. |
| `Permission` | Unique capability granted to one or more roles. |
| `Post` | Canonical app, game, or journal entry. An optional one-to-one app record distinguishes catalog posts from articles. Includes author or byline, editorial HTML, status, schedule, preview token, and optional SEO record. |
| `App` | Android identity, app or game type, unique package ID, category, publisher, compatibility, media, verified sources, release and editorial flags, FAQ entries, and download count. Can reference related app records. |
| `AppVersion` | Release notes, publication date, optional compatibility and file size. A version string is unique within its app. |
| `DownloadFile` | Hosted object or official external URL tied to a version. Tracks distribution evidence, scan state, SHA-256, and activation. Version deletion is restricted while files reference it. |
| `PostRevision` | Versioned snapshot of an editorial change with optional staff attribution. |
| `Page` | Editable informational, legal, and landing page content with status, schedule, SEO, and FAQ entries. |
| `Service` | Editable service description, status, schedule, SEO, and FAQ entries. |
| `Category` | Named app or game grouping with original description and optional SEO metadata. |
| `Tag` | Unique editorial label. Posts and tags are many-to-many. |
| `Media` | Media record with URL, optional storage key, type, dimensions, size, alt text, and optional uploader. |
| `Comment` | Moderated response associated with a post. |
| `Review` | Moderated app opinion and rating from 1 to 5. |
| `SeoMetadata` | Metadata, sharing fields, keywords, canonical and crawler directives, and optional structured data for exactly one post, page, service, or category. |
| `Redirect` | Source and destination paths, enabled state, 301 or 302 status code, and hit count. |
| `SiteSetting` | Named JSON settings used by the website and administration tools. |
| `HomepageSection` | Ordered, configurable section with type, visibility, item limit, copy, and section-specific settings. |
| `NavigationMenu` | Named header or footer menu. |
| `NavigationItem` | Ordered menu link with an optional parent to support grouped navigation. |
| `Advertisement` | Disabled-by-default advertisement creative, destination, and placement. |
| `ContactSubmission` | Contact form inbox entry, source path, and triage status. |
| `AppRequest` | Request for a catalog listing, optional official URL, and triage status. |
| `IssueReport` | Report for a catalog page or download and triage status. |
| `NewsletterSubscription` | Unique subscription email, creation and withdrawal timestamps, and opaque unsubscribe token. |
| `DownloadEvent` | Hosted or external download start or failure. Links to related records when available. |
| `NotFoundEvent` | Aggregated first and latest timestamps and total hit count per path. |
| `TrafficDaily` | Daily UTC count keyed by canonical public pathname. An enabled site setting and the visitor’s analytics choice are required. Each row holds only the day, pathname, and count. |
| `AuditLog` | Timestamped action, optional staff identity, affected record, and structured operation details. |

## Search and integrity

- Scheduled content becomes eligible for public queries at its publication timestamp.
- Composite indexes cover publication status and date, catalog type and category, versions, moderation status, and analytics time ranges.
- The `pg_trgm` extension and GIN indexes support substring matches on app name, developer, package, category, and post title. Provision the extension on managed PostgreSQL if the migration role cannot create it.
- Active hosted files require a recorded clean scan, authorization evidence, SHA-256, positive size, and a released object key. Active external records require authorization evidence and an HTTPS source.
- Deletion behavior preserves event and audit history through nullable references. Editorial child records such as SEO metadata follow their parent. File references protect versions against cascading deletions that would leave objects behind.
- The initial migration and database-only constraints run transactionally. Retain hand-written SQL constraints in future migrations, because some checks and operator-class indexes are outside the Prisma model representation.

## Seeding

`npm run db:seed` creates standard roles, starter pages and categories, homepage sections, menus, and publication settings. Optional staff creation requires both `ADMIN_EMAIL` and `ADMIN_PASSWORD`, with an optional `ADMIN_NAME`. Settings and editorial records already in the database remain editable after a seed rerun.

`npm run db:seed:demo` adds six sourced, noindex development listings to a disposable database. Run this command with a non-production environment and database. See [CONTENT_PLAN.md](CONTENT_PLAN.md) for sources and publication states.
