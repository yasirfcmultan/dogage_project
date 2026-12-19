# Droidfield release verification

Environment used for local checks on November 29, 2026. Windows PowerShell, Node.js 22.23.5, PostgreSQL 17.12 and desktop Chrome. The application was exercised against disposable databases with the optional development catalog.

## Database and unit checks

- Applied all three migrations to fresh PostgreSQL databases. Verified role grants, exclusion of demo apps from the standard seed, explicit noindex demo fixtures, and idempotent reseeding.
- PostgreSQL rejected invalid review ratings and unverified active download rows.
- Integration tests verified that 12 concurrent opted-in page views produced a single daily aggregate with the correct total. Private and redirected paths, declined consent, cross-origin requests and disabled collection left the aggregate unchanged.
- All 15 unit tests passed. Coverage includes sanitization, validation, scheduled publication, passwords, APK archive checks, delivery eligibility, ClamAV response handling, request origin and size limits, redirects, SEO policy and scoring, and consent-based traffic classification.
- The real PostgreSQL traffic integration test passed. Twelve simultaneous opted-in page views produced one aggregate row with the correct count.

## Distribution checks

The isolated object-storage test used a real, private S3-compatible bucket. A valid signed URL returned the exact fixture bytes as an attachment. Unsigned, altered and expired URLs returned 403. Tests also checked quarantine, scan retry, promotion, checksum verification, permission gates, download events, failed issuance, and external fallback tracking. The Docker deployment uses SeaweedFS for the same S3 API. See the browser and service results below for the final verification coverage.

The live distribution run used a real ClamAV 1.5.4 daemon with an inert local test signature. It verified a clean promotion, a detected-file quarantine, scanner outage behavior and later retry. The test database and temporary service processes were removed after the run.

## Application checks

- ESLint completed with zero warnings. Strict TypeScript checking and the optimized standalone production build passed.
- All nine Chrome journeys passed in 32.3 seconds. They cover autocomplete, catalog filters, official-source tracking, service and request forms, sitemap exclusions, canonical metadata, mobile theme and navigation, real HTTP 404 status, signed-out Studio access, draft preview isolation, post publication and trash, contributor permissions, app and game publication, and version history.
- The runtime dependency advisory check reported zero vulnerabilities.
- The Compose file passed strict YAML parsing and the Compose specification schema. Referenced Node, PostgreSQL, Redis, SeaweedFS and ClamAV image tags resolved in their registries. Docker Engine was unavailable in the test environment, so the complete Compose stack was not started as one unit.

## Measured homepage results

Lighthouse ran against the standalone production candidate in headless desktop Chrome.

| Category or metric | Result |
| --- | ---: |
| Performance | 96 |
| Accessibility | 100 |
| Best practices | 100 |
| SEO | 100 |
| Largest Contentful Paint | 2.3 s |
| Cumulative Layout Shift | 0 |
| Total Blocking Time | 170 ms |
| First Contentful Paint | 1.2 s |

The lab run does not provide Interaction to Next Paint. Collect INP from opted-in field telemetry or a privacy-reviewed real-user monitoring service after launch.

## Production checklist

- Configure secrets, production HTTPS, trusted forwarding headers and private object endpoints.
- Review and publish the four owner policy drafts, approve proposed services, and supply verifiable real catalog listings.
- Verify the selected production host, HTTPS ingress, Redis, bucket policy, ClamAV signature updates and operational monitoring.
- Plan newsletter sending and test encrypted backup restoration before accepting files or collecting live data.
- Re-run Lighthouse and accessibility checks with the production catalog, network, image CDN and third-party tags.
