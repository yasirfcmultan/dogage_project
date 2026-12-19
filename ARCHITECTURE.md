# Droidfield architecture

## Runtime

Next.js App Router and React render public and Studio pages. Strict TypeScript covers shared models and templates. Tailwind, shadcn-style Radix primitives, Lucide, and CSS design tokens support light and dark themes, responsive navigation, and accessible controls.

Prisma queries PostgreSQL from Node server components, route handlers and server actions. Studio validates mutation input with Zod, checks an Auth.js staff session against PostgreSQL permissions, and records editorial audit events. Contributors edit their own drafts. Editors can publish and moderate. Administrators manage permissions, distribution, configuration and exports.

Catalog metadata, content, news, homepage sections, navigation and form submissions all persist in PostgreSQL. Published rows and scheduled rows whose publication time has arrived provide the public view. A separate noindex tokenized route allows editorial preview.

Redis coordinates rate limiting across instances. APK data moves into a private object quarantine. ClamAV scans bounded file content. Clean, checksum-verified bytes move to the private release prefix and still require a separate activation. An eligible download receives a short-lived signature. The same workflow tracks issuance and failures. Managed images are decoded, resized and encoded as WebP before entering a separate private object prefix.

## Public routes

| Area | Routes |
| --- | --- |
| Home and collections | `/`, `/trending`, `/latest-updates`, `/popular-apps`, `/popular-games`, `/upcoming` |
| Catalog | `/apps`, `/games`, `/categories`, `/category/[slug]`, `/search` |
| App and game details | `/apps/[slug]`, `/games/[slug]` |
| Release history | `/apps/[slug]/versions`, `/games/[slug]/versions` |
| Download experiences | `/apps/[slug]/download`, `/games/[slug]/download` |
| Services and guides | `/services`, `/services/[slug]`, `/blog`, `/blog/[slug]` |
| Company and help | `/about-us`, `/contact-us`, `/faqs`, `/developers`, `/request-app`, `/report-issue`, `/newsletter/unsubscribe` |
| Legal pages | `/privacy-policy`, `/terms-and-conditions`, `/dmca`, `/disclaimer` |
| Crawlers | `/robots.txt`, `/sitemap.xml`, `/sitemaps/{apps,games,blog,pages,categories}.xml`, `/llms.txt` when enabled |

Unknown resources use the application 404 screen and eligible public paths are counted for Studio. Studio access restrictions render 403. Server and root errors provide recovery links.

## Studio routes

All paths below are under `/admin`. `/login` is the staff sign-in page.

| Module area | Paths |
| --- | --- |
| Dashboard and post editor | `/`, `/posts`, `/posts/new`, `/posts/[id]` |
| Editorial lists | `/apps`, `/games`, `/blog`, `/services`, `/pages`, `/categories`, `/tags`, `/media` |
| Distribution | `/versions`, `/downloads` |
| Moderation | `/reviews`, `/app-requests`, `/contact-submissions`, `/issue-reports`, `/newsletters` |
| Search and measurements | `/seo`, `/redirects`, `/not-found`, `/analytics` |
| Site builders | `/homepage`, `/header`, `/footer`, `/menus`, `/theme`, `/advertisements` |
| Administration | `/users`, `/security`, `/audit`, `/backups` |

## HTTP endpoints

- `/api/auth/[...nextauth]` serves Auth.js.
- `/api/search` returns limited autocomplete results for published listings and categories.
- `/api/forms/[kind]` validates public contact, request, issue, newsletter, review, comment and unsubscribe submissions.
- `/api/downloads/[id]` resolves eligible files to an official URL or signed release URL.
- `/api/downloads/official/[id]` validates and records a published app’s official source click.
- `/api/traffic` records opted-in public page views in daily path aggregates.
- `/api/media/[id]` serves processed public WebP media.
- `/api/admin/downloads/upload`, `/api/admin/seo-check` and `/api/admin/export` require the corresponding staff permissions.

## Performance strategy

The catalog and Studio are rendered dynamically because they depend on publication time, current site settings, metadata, per-request script nonces and permissions. Slug, visibility, taxonomy, lookup and text-search indexes support database queries. The build serves immutable Next chunks and precompressed local artwork through the normal asset pipeline. Managed and local images use responsive image delivery where applicable. Site settings and route resolution use request-level deduplication. Monitor server and browser performance after installing the production dataset and ingress.
