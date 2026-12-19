# Droidfield

Droidfield is a self-hosted Android app and game catalog with an editorial CMS. Visitors can discover releases, find an official source, review version history and submit feedback. Staff work in Studio at `/admin`.

## Start with Docker

You need Docker Engine with Compose v2, an available port 3000 and enough memory for PostgreSQL, Redis, Next.js, SeaweedFS and the ClamAV signature database.

1. Copy `.env.example` to `.env`.
2. Set a random hexadecimal `POSTGRES_PASSWORD`, a random `AUTH_SECRET` of at least 32 bytes, an S3 access key and a strong S3 secret. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` for the initial administrator. Use at least 16 characters for new Studio passwords and at most 72 UTF-8 bytes. Keep the file private.
3. Run `docker compose up --build -d`. The migration job applies PostgreSQL migrations and seeds editorial defaults. S3 storage is initialized as private. ClamAV needs to retrieve its first signature database before it can scan files.
4. Open [the site](http://localhost:3000) and [Studio](http://localhost:3000/admin). Check migration and scanner startup with `docker compose logs migrate antivirus`. Remove the initial administrator password from `.env` once the account exists.

Production Compose seeds a catalog shell, guides, a discovery service, and editable policy drafts. Once the owner supplies verified listings, Studio can publish them. The separately invoked development seed adds six labeled, sourced, noindex listings linked to their official sources.

## Develop locally

Use Node.js 22, npm, PostgreSQL 17 and Redis. Start supporting services from Compose or configure your own. Use the internal database and storage URLs appropriate to the process running Next.

```sh
npm ci
npm run db:generate
npm run db:migrate
npm run db:seed
npm run db:seed:demo
npm run dev
```

The demo seed requires a development environment. For native Next.js with the provided database and Redis containers, use development port bindings limited to localhost, or bring your own local database and Redis. In a disposable environment without Redis, setting `ALLOW_LOCAL_RATE_LIMIT=true` opts into process-local limiting. Preserve Redis for production replicas.

Run verification with:

```sh
npm run lint
npm run typecheck
npm test
npm run test:integration
npm run build
npx playwright install chromium
npm run test:e2e
```

Browser tests expect an isolated database with the development fixtures. Set `BASE_URL` when testing a running instance and supply the seeded `ADMIN_EMAIL` and `ADMIN_PASSWORD` in the test process. `PLAYWRIGHT_CHROMIUM_EXECUTABLE` can point to an existing Chrome or Chromium installation.

Set `TEST_DATABASE_URL` to a migrated disposable PostgreSQL database for integration tests. Never point test tooling at the public database.

## Configure a live deployment

- Set `SITE_URL` and `AUTH_URL` to the same final HTTPS origin and set `ENABLE_HSTS=true` after HTTPS is active. Put the service behind an HTTPS reverse proxy or managed ingress. Compose binds the web and local object-storage ports to loopback.
- Set `TRUST_PROXY_HEADERS=true` only when the ingress strips and replaces forwarding headers. Allow the configured upload size through the proxy, with room for the multipart envelope. Put PostgreSQL, Redis, ClamAV and the S3 management endpoint on a private network.
- Set `S3_ENDPOINT` for the web process and `S3_PUBLIC_ENDPOINT` to the browser-reachable HTTPS object endpoint. Use a private bucket and a limited service account in a live deployment. The Compose credentials bootstrap the local storage server and illustrate the private-bucket topology. For role-based cloud storage, provide a dedicated IAM role and confirm every storage path uses its credential provider.
- Verify signature updates and a clean, authorized test upload before opening APK distribution. Retain publisher permission evidence at app and file level. Validate the file on a device or controlled release pipeline before activating it.
- Customize branding, menus, homepage sections and ad slots in Studio. Review each of the four policy drafts for the selected jurisdiction and real operations before publishing. Confirm the status and scope of each proposed service before offering it publicly.
- Optionally set Search Console, GA4 and GTM values in Studio. Validate only approved tags and collect visitor consent where required. The internal dashboard reports observed requests, submitted forms and download-link issuance.
- Connect a mail provider or select a newsletter export workflow before sending mail. Studio receives contact, app requests and issue reports in PostgreSQL. Owner-led inbox review provides the default workflow.

## Back up and restore

Download an editorial JSON export in Studio under **Backup & export**. Use separate infrastructure backups for database recovery and the private media and distribution files.

Create a consistent PostgreSQL dump with `docker compose exec -T postgres pg_dump -U droidfield -Fc -f /tmp/droidfield.dump droidfield` and copy it out with `docker compose cp postgres:/tmp/droidfield.dump ./droidfield.dump`. Transfer the dump into access-controlled encrypted backup storage. Enable versioned or scheduled backups for the private object prefixes `media/`, `releases/` and `quarantine/` and coordinate snapshots with changes to the release catalog. Apply the owner’s retention and deletion policy to every copy.

Restore a backup first into a new private PostgreSQL database with `pg_restore --exit-on-error --no-owner`, restore the matching object snapshot into a separate private bucket, and validate record counts, admin access, managed images and a permitted test download before a production cutover. Keep secrets and Auth.js keys in the deployment secret manager so they can be rotated independently of database restores.

## Project reference

- [Architecture and routes](./ARCHITECTURE.md)
- [Database and migrations](./DATABASE_SCHEMA.md)
- [Editorial sources and policies](./CONTENT_PLAN.md)
- [SEO details](./SEO_CHECKLIST.md)
- [Release verification](./TEST_REPORT.md)
