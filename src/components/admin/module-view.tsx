import type { ReactNode } from "react";
import Link from "next/link";
import { Prisma } from "@prisma/client";
import { ApkUpload } from "@/components/admin/apk-upload";
import { Area, Check, Field, SelectField, options } from "@/components/admin/fields";
import { StudioForm } from "@/components/admin/form";
import { AdEditor, MenuEditor, NavigationEditor, PageEditor, RedirectEditor, Remove, SectionEditor, SettingsEditor, TaxonomyEditor, UserEditor, VersionEditor, seoChecks } from "@/components/admin/record-editors";
import { Button } from "@/components/ui/button";
import { hasPermission, type Actor } from "@/lib/access";
import { manageDownload } from "@/lib/admin/distribution";
import { saveMedia } from "@/lib/admin/media";
import type { Module } from "@/lib/admin/modules";
import { assignMenu, moderate } from "@/lib/admin/records";
import { db } from "@/lib/db";
import { findOrphanPages } from "@/lib/seo-inventory";

export type StudioQuery = { page?: string; id?: string; app?: string; source?: string; q?: string };
const displayDate = (value: Date) => new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(value);
const displayStatus = (value: string) => value.toLowerCase().replaceAll("_", " ");
const take = 35;
const pageNumber = (value?: string) => Math.max(1, Math.min(5000, Math.trunc(Number(value)) || 1));
const scope = (query: StudioQuery) => ({ take: take + 1, skip: take * (pageNumber(query.page) - 1) });
const statuses = ["NEW", "IN_PROGRESS", "RESOLVED"];
const moderation = ["PENDING", "APPROVED", "REJECTED"];
const asPairs = (data: { id: string; name: string }[]): [string, string][] => data.map(({ id, name }) => [id, name]);

function Pager({ query, more }: { query: StudioQuery; more: boolean }) {
  const page = pageNumber(query.page);
  if (page === 1 && !more) return null;
  const href = (value: number) => {
    const params = new URLSearchParams();
    if (query.app) params.set("app", query.app);
    if (query.q) params.set("q", query.q);
    params.set("page", String(value));
    return `?${params}`;
  };
  return <nav aria-label="Record pages" className="studio-buttons">
    {page > 1 && <Button asChild variant="outline"><Link href={href(page - 1)}>Previous page</Link></Button>}
    <span>Page {page}</span>
    {more && <Button asChild variant="outline"><Link href={href(page + 1)}>Next page</Link></Button>}
  </nav>;
}

type Identified = { id: string };
function Records<Row extends Identified>({ rows, query, render, empty = "No records yet." }: { rows: Row[]; query: StudioQuery; render: (row: Row) => ReactNode; empty?: string }) {
  return <>{rows.slice(0, take).map((row) => <div key={row.id}>{render(row)}</div>)}{!rows.length && <div className="studio-panel"><p>{empty}</p></div>}
    <Pager query={query} more={rows.length > take} /></>;
}

function Item({ label, detail, children }: { label: ReactNode; detail?: ReactNode; children: ReactNode }) {
  return <details className="studio-panel" open={false}>
    <summary>{label}{detail && <small> · {detail}</small>}</summary>
    {children}
  </details>;
}

function NewRecord({ label, children }: { label: string; children: ReactNode }) {
  return <details className="studio-panel"><summary>{label}</summary>{children}</details>;
}

async function getSettings() {
  return Object.fromEntries((await db.siteSetting.findMany()).map(({ key, value }) => [key, value]));
}

async function Posts({ module, query, actor }: { module: "posts" | "apps" | "games" | "blog"; query: StudioQuery; actor: Actor }) {
  const canPublish = hasPermission(actor, "catalog:publish");
  const name = query.q?.trim().slice(0, 100);
  const where: Prisma.PostWhereInput = {
    ...(!canPublish && { authorId: actor.id, status: "DRAFT" }),
    ...(module === "apps" || module === "games" ? { app: { is: { type: module === "apps" ? "APP" : "GAME" } } }
      : module === "blog" ? { app: { is: null } } : {}),
    ...(name && { OR: [{ title: { contains: name, mode: "insensitive" } }, { slug: { contains: name, mode: "insensitive" } }] }),
  };
  const rows = await db.post.findMany({ ...scope(query), where, include: { app: { select: { type: true } } }, orderBy: { updatedAt: "desc" } });
  return <>
    <div className="studio-buttons"><Button asChild><Link href={`/admin/posts/new?kind=${module === "games" ? "GAME" : module === "blog" ? "BLOG" : "APP"}`}>Add new post</Link></Button></div>
    <form method="get" className="studio-panel">
      <Field label="Find a post" name="q" defaultValue={name} type="search" />
      <Button type="submit" variant="outline">Search posts</Button>
    </form>
    <section className="studio-panel">
      {rows.length ? <ul className="studio-rows">{rows.slice(0, take).map((post) => <li key={post.id}>
        <Link href={`/admin/posts/${post.id}`}>{post.title}</Link><small>{post.app?.type.toLowerCase() ?? "blog"} · {displayStatus(post.status)}</small>
      </li>)}</ul> : <p>No posts match this view.</p>}
      <Pager query={query} more={rows.length > take} />
    </section>
  </>;
}

async function Versions({ query }: { query: StudioQuery }) {
  const [apps, entries] = await Promise.all([
    db.app.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.appVersion.findMany({ ...scope(query), where: query.app ? { appId: query.app } : {}, include: { app: { select: { name: true } }, _count: { select: { downloads: true } } }, orderBy: { releasedAt: "desc" } }),
  ]);
  return <>
    <NewRecord label="Add a version"><VersionEditor apps={asPairs(apps)} selected={query.app} /></NewRecord>
    {query.app && <p><Link href="/admin/versions">Show all versions</Link></p>}
    <Records rows={entries} query={query} render={(row) => <Item label={`${row.app.name} · ${row.version}`} detail={`${row._count.downloads} file records`}>
      <VersionEditor row={row} apps={asPairs(apps)} />
      <p><Link href={`/admin/downloads?id=${row.id}`}>Open download manager for this version</Link></p>
    </Item>} />
  </>;
}

async function Downloads({ query }: { query: StudioQuery }) {
  const [versions, records] = await Promise.all([
    db.appVersion.findMany({ where: query.id ? { id: query.id } : {}, orderBy: { releasedAt: "desc" }, include: { app: { select: { name: true } } } }),
    db.downloadFile.findMany({ ...scope(query), where: query.id ? { versionId: query.id } : {}, orderBy: { createdAt: "desc" }, include: { version: { include: { app: { select: { name: true } } } } } }),
  ]);
  const choices: [string, string][] = versions.map((item) => [item.id, `${item.app.name} · ${item.version}`]);
  const maxBytes = Number(process.env.DOWNLOAD_MAX_BYTES || 52_428_800);
  return <>
    {query.id && <p><Link href="/admin/downloads">Show all download records</Link></p>}
    {versions.length ? <div className="studio-grid">
      <ApkUpload versions={choices} maxBytes={Number.isFinite(maxBytes) ? maxBytes : 52_428_800} />
      <StudioForm action={manageDownload.bind(null, "external", "")} label="Add official URL">
        <h2>Register an official destination</h2>
        <SelectField label="Version" name="versionId" required><option value="">Choose a version</option>{options(choices)}</SelectField>
        <Field label="Official HTTPS URL" name="externalUrl" type="url" required />
        <Area label="How you verified the developer or store destination" name="authorizationEvidence" maxLength={4000} required />
        <Check label="I verified this official destination" name="authorizationVerified" required />
      </StudioForm>
    </div> : <p>Add a version in the <Link href="/admin/versions">Version manager</Link> to begin.</p>}
    <Records rows={records} query={query} render={(row) => <Item label={`${row.version.app.name} ${row.version.version} · ${row.fileName}`} detail={`${displayStatus(row.scanStatus)} · ${row.isActive ? "active" : "inactive"}`}>
      <p>{row.kind === "HOSTED" ? "Hosted APK" : row.externalUrl} · {displayDate(row.createdAt)}</p>
      {row.sha256 && <p className="studio-code">SHA-256 {row.sha256}</p>}
      {row.sizeBytes && <p>{row.sizeBytes.toLocaleString()} bytes</p>}
      <p>{row.authorizationEvidence}</p>
      {row.kind === "HOSTED" && ["PENDING", "ERROR"].includes(row.scanStatus) && <StudioForm action={manageDownload.bind(null, "scan", row.id)} label="Retry scan"><p>Scan the file in quarantine.</p></StudioForm>}
      {(row.isActive || ["CLEAN", "NOT_APPLICABLE"].includes(row.scanStatus)) && <StudioForm action={manageDownload.bind(null, row.isActive ? "deactivate" : "activate", row.id)} label={row.isActive ? "Deactivate download" : "Activate download"}>
        <p>{row.isActive ? "Stop issuing new links for this file." : "Allow this file to appear on the published listing."}</p>
      </StudioForm>}
    </Item>} />
  </>;
}

type InboxRow = { id: string; name: string; email: string; status: string; createdAt: Date };
function InboxItem({ row, label, module, choices = statuses, children }: { row: InboxRow; label: string; module: string; choices?: string[]; children: ReactNode }) {
  return <Item label={label} detail={displayStatus(row.status)}>
    <p>{row.name} · {row.email} · {displayDate(row.createdAt)}</p>
    {children}
    <StudioForm action={moderate.bind(null, module, row.id)} label="Update status">
      <SelectField label="Status" name="status" defaultValue={row.status}>{options(choices)}</SelectField>
    </StudioForm>
  </Item>;
}

async function Inbox({ module, query }: { module: "app-requests" | "contact-submissions" | "issue-reports" | "reviews" | "newsletters"; query: StudioQuery }) {
  const listOptions = { ...scope(query), orderBy: { createdAt: "desc" } } as const;
  if (module === "app-requests") return <Records query={query} rows={await db.appRequest.findMany(listOptions)} render={(row) =>
    <InboxItem row={row} module={module} label={row.appName}><p>{row.officialUrl}</p><p>{row.reason}</p></InboxItem>} />;
  if (module === "contact-submissions") return <Records query={query} rows={await db.contactSubmission.findMany(listOptions)} render={(row) =>
    <InboxItem row={row} module={module} label={row.subject}><p>{row.sourcePath}</p><p>{row.message}</p></InboxItem>} />;
  if (module === "issue-reports") return <Records query={query} rows={await db.issueReport.findMany(listOptions)} render={(row) =>
    <InboxItem row={row} module={module} label={row.reason}><p>{row.url}</p><p>{row.details}</p></InboxItem>} />;
  if (module === "newsletters") return <Records query={query} rows={await db.newsletterSubscription.findMany({ ...scope(query), orderBy: { subscribedAt: "desc" } })} render={(row) =>
    <Item label={row.email} detail={row.unsubscribedAt ? "unsubscribed" : "subscribed"}>
      <p>Subscribed {displayDate(row.subscribedAt)} UTC</p>
      {!row.unsubscribedAt && <StudioForm action={moderate.bind(null, module, row.id)} label="Unsubscribe"><p>Remove this address from the active list.</p></StudioForm>}
    </Item>} />;
  const [reviews, comments] = await Promise.all([
    db.review.findMany({ ...listOptions, include: { app: { select: { name: true } } } }),
    db.comment.findMany({ ...listOptions, include: { post: { select: { title: true } } } }),
  ]);
  return <>
    <h2>App reviews</h2>
    <Records query={query} rows={reviews} render={(row) => <InboxItem row={row} label={`${row.app.name} · ${row.rating}/5`} module="reviews" choices={moderation}><p>{row.body}</p></InboxItem>} />
    <h2>Article comments</h2>
    <Records query={query} rows={comments} render={(row) => <InboxItem row={row} label={row.post.title} module="comments" choices={moderation}><p>{row.body}</p></InboxItem>} />
  </>;
}

async function Analytics({ actor }: { actor: Actor }) {
  const since = new Date(Date.now() - 30 * 86400000);
  const [started, failed, submissions, requests, popular, failures, settings, traffic, pageViews] = await Promise.all([
    db.downloadEvent.count({ where: { outcome: "STARTED", createdAt: { gte: since } } }),
    db.downloadEvent.count({ where: { outcome: "FAILED", createdAt: { gte: since } } }),
    db.contactSubmission.count({ where: { createdAt: { gte: since } } }),
    db.appRequest.count({ where: { createdAt: { gte: since } } }),
    db.app.findMany({ where: { downloadCount: { gt: 0 }, post: { status: "PUBLISHED" } }, orderBy: { downloadCount: "desc" }, take: 10, select: { id: true, name: true, downloadCount: true } }),
    db.downloadEvent.findMany({ where: { outcome: "FAILED" }, orderBy: { createdAt: "desc" }, take: 10, include: { app: { select: { name: true } } } }),
    getSettings(),
    db.trafficDaily.groupBy({ by: ["path"], where: { day: { gte: since } }, _sum: { views: true }, orderBy: { _sum: { views: "desc" } }, take: 12 }),
    db.trafficDaily.aggregate({ where: { day: { gte: since } }, _sum: { views: true } }),
  ]);
  return <>
    <p>Last 30 days</p>
    <div className="studio-stats">{[["Download links issued", started], ["Failed download requests", failed], ["Contact submissions", submissions], ["App requests", requests]].map(([name, value]) =>
      <section className="studio-panel" key={name}><span>{name}</span><strong>{value}</strong></section>)}</div>
    <div className="studio-grid">
      <section className="studio-panel"><h2>Opt-in page views</h2>
        <p>{(pageViews._sum.views ?? 0).toLocaleString()} recorded in this period.</p>
        {traffic.length ? <ul className="studio-rows">{traffic.map((row) => <li key={row.path}><Link href={row.path}>{row.path}</Link><strong>{row._sum.views ?? 0}</strong></li>)}</ul> : <p>Page views appear after visitors opt in and open public pages.</p>}
      </section>
      <section className="studio-panel"><h2>Most-requested downloads</h2>
        {popular.length ? <ul className="studio-rows">{popular.map((row) => <li key={row.id}>{row.name}<strong>{row.downloadCount}</strong></li>)}</ul> : <p>Download activity will appear here.</p>}
      </section>
      <section className="studio-panel"><h2>Recent failures</h2>
        {failures.length ? <ul className="studio-rows">{failures.map((row) => <li key={row.id}>{row.app?.name ?? "Unrecognized file"}<small>{displayDate(row.createdAt)}</small></li>)}</ul> : <p>No failed requests recorded.</p>}
      </section>
    </div>
    {hasPermission(actor, "settings:manage") && <SettingsEditor module="analytics" settings={settings} />}
  </>;
}

async function SeoManager() {
  const [settings, orphans, titles, descriptions] = await Promise.all([
    getSettings(), findOrphanPages(),
    db.seoMetadata.groupBy({ by: ["title"], where: { title: { not: "" } }, having: { title: { _count: { gt: 1 } } }, _count: { title: true }, orderBy: { title: "asc" }, take: 30 }),
    db.seoMetadata.groupBy({ by: ["description"], where: { description: { not: "" } }, having: { description: { _count: { gt: 1 } } }, _count: { description: true }, orderBy: { description: "asc" }, take: 30 }),
  ]);
  return <>
    <p>Open a post, category, service or page to edit its metadata and analyze its content.</p>
    <SettingsEditor module="seo" settings={settings} />
    <section className="studio-panel"><h2>Duplicate metadata</h2>
      {titles.length || descriptions.length ? <ul className="studio-rows">
        {titles.map((row) => <li key={`t:${row.title}`}>{row.title}<small>{row._count.title} titles</small></li>)}
        {descriptions.map((row) => <li key={`d:${row.description}`}>{row.description}<small>{row._count.description} descriptions</small></li>)}
      </ul> : <p>No exact duplicate metadata values found.</p>}
    </section>
    <section className="studio-panel"><h2>Unlinked static pages</h2>
      {orphans.length ? <ul className="studio-rows">{orphans.map((row) => <li key={row.path}><Link href={row.path}>{row.title}</Link><small>{row.path}</small></li>)}</ul> : <p>Every indexable static page is reachable from the inspected content.</p>}
    </section>
  </>;
}

export async function ModuleView({ module, query, actor }: { module: Module; query: StudioQuery; actor: Actor }) {
  if (module === "posts" || module === "apps" || module === "games" || module === "blog") return <Posts module={module} query={query} actor={actor} />;
  if (module === "versions") return <Versions query={query} />;
  if (module === "downloads") return <Downloads query={query} />;
  if (module === "reviews" || module === "app-requests" || module === "contact-submissions" || module === "issue-reports" || module === "newsletters") return <Inbox module={module} query={query} />;
  if (module === "analytics") return <Analytics actor={actor} />;
  if (module === "seo") return <SeoManager />;
  if (module === "theme" || module === "security") return <SettingsEditor module={module} settings={await getSettings()} />;
  if (module === "backups") return <section className="studio-panel">
    <h2>Catalog export</h2><p>Download a JSON snapshot of editorial content, navigation and site configuration.</p>
    <p>Use PostgreSQL and object-storage backups for full recovery. The deployment README includes the restore procedure.</p>
    <div className="studio-buttons"><Button asChild><Link href="/api/admin/export" prefetch={false} download>Download catalog export</Link></Button></div>
  </section>;
  if (module === "audit") {
    const rows = await db.auditLog.findMany({ ...scope(query), orderBy: { createdAt: "desc" }, include: { actor: { select: { name: true } } } });
    return <Records rows={rows} query={query} render={(row) => <Item label={`${row.action} · ${row.entity}`} detail={displayDate(row.createdAt)}>
      <p>{row.actor?.name ?? "System"} {row.entityId && `· ${row.entityId}`}</p><pre className="studio-code">{JSON.stringify(row.details, null, 2)}</pre>
    </Item>} />;
  }
  if (module === "not-found") {
    const rows = await db.notFoundEvent.findMany({ ...scope(query), orderBy: { lastSeenAt: "desc" } });
    return <Records rows={rows} query={query} render={(row) => <div className="studio-panel"><h2>{row.path}</h2><p>{row.hits} requests · last seen {displayDate(row.lastSeenAt)} UTC</p>
      <p><Link href={`/admin/redirects?source=${encodeURIComponent(row.path)}`}>Create a redirect</Link></p>
    </div>} />;
  }
  if (module === "redirects") {
    const rows = await db.redirect.findMany({ ...scope(query), orderBy: { sourcePath: "asc" } });
    return <>
      {query.source ? <RedirectEditor source={query.source} /> : <NewRecord label="Add a redirect"><RedirectEditor /></NewRecord>}
      <Records rows={rows} query={query} render={(row) => <Item label={`${row.sourcePath} → ${row.targetPath}`} detail={`${row.statusCode} · ${row.hits} hits`}>
        <RedirectEditor row={row} /><Remove module={module} id={row.id} />
      </Item>} />
    </>;
  }
  if (module === "homepage") {
    return <>
      <NewRecord label="Add a homepage section"><SectionEditor /></NewRecord>
      <Records query={query} rows={await db.homepageSection.findMany({ ...scope(query), orderBy: { position: "asc" } })} render={(row) => <Item label={row.title} detail={`order ${row.position} · ${row.enabled ? "visible" : "hidden"}`}><SectionEditor row={row} /></Item>} />
    </>;
  }
  if (module === "advertisements") {
    return <>
      <NewRecord label="Add an advertisement"><AdEditor /></NewRecord>
      <Records query={query} rows={await db.advertisement.findMany({ ...scope(query), orderBy: { name: "asc" } })} render={(row) => <Item label={row.name} detail={row.enabled ? "enabled" : "disabled"}><AdEditor row={row} /><Remove module={module} id={row.id} /></Item>} />
    </>;
  }
  if (module === "menus") {
    const settings = await getSettings();
    const active = ["header", "footer", settings.headerMenuKey, settings.footerMenuKey];
    return <>
      <p>Create menu definitions here, then choose which to publish in the <Link href="/admin/header">Header builder</Link> and <Link href="/admin/footer">Footer builder</Link>.</p>
      <NewRecord label="Add a menu definition"><MenuEditor /></NewRecord>
      <Records query={query} rows={await db.navigationMenu.findMany({ ...scope(query), orderBy: { title: "asc" } })} render={(row) => <Item label={row.title} detail={row.key}>
        <MenuEditor row={row} />{!active.includes(row.key) && <Remove module={module} id={row.id} />}
      </Item>} />
    </>;
  }
  if (module === "header" || module === "footer") {
    const [assignment, menus] = await Promise.all([
      db.siteSetting.findUnique({ where: { key: `${module}MenuKey` } }),
      db.navigationMenu.findMany({ orderBy: { title: "asc" } }),
    ]);
    const key = typeof assignment?.value === "string" ? assignment.value : module;
    const items = await db.navigationItem.findMany({ where: { menu: { key } }, orderBy: [{ position: "asc" }, { title: "asc" }] });
    const top = asPairs(items.filter((row) => !row.parentId).map((row) => ({ id: row.id, name: row.title })));
    return <>
      {menus.length > 0 && <StudioForm action={assignMenu.bind(null, module)} label="Use this menu">
        <SelectField label="Active menu" name="menuKey" defaultValue={key}>{options(menus.map(({ key, title }) => [key, title] as const))}</SelectField>
      </StudioForm>}
      <NewRecord label="Add a navigation link"><NavigationEditor module={module} top={top} /></NewRecord>
      <Records query={query} rows={items.slice(scope(query).skip, scope(query).skip + take + 1)} render={(row) => <Item label={row.title} detail={`${row.url} · position ${row.position}`}>
        <NavigationEditor module={module} top={top} row={row} /><Remove module={module} id={row.id} />
      </Item>} />
    </>;
  }
  if (module === "users") {
    const rows = await db.user.findMany({ ...scope(query), orderBy: { name: "asc" }, select: { id: true, name: true, email: true, active: true, role: { select: { key: true } } } });
    return <>
      <NewRecord label="Create a staff account"><UserEditor /></NewRecord>
      <Records query={query} rows={rows} render={(row) => <Item label={row.name} detail={`${displayStatus(row.role.key)} · ${row.active ? "active" : "disabled"}`}><UserEditor row={row} /></Item>} />
    </>;
  }
  if (module === "media") {
    const rows = await db.media.findMany({ ...scope(query), where: actor.role === "CONTRIBUTOR" ? { uploadedById: actor.id } : {}, orderBy: { createdAt: "desc" } });
    return <>
      <NewRecord label="Add an image"><StudioForm action={saveMedia.bind(null, "")} label="Save media">
        <Field label="Image up to 5 MiB" name="file" type="file" accept="image/webp,image/avif,image/jpeg,image/png" />
        <Field label="Existing authorized image URL" name="url" />
        <Field label="Alternative description" name="alt" maxLength={300} />
      </StudioForm></NewRecord>
      <Records query={query} rows={rows} render={(row) => <Item label={row.fileName} detail={row.contentType}>
        <p className="studio-code">{row.url}</p>
        <StudioForm action={saveMedia.bind(null, row.id)} label="Save alternative text"><Field label="Alternative description" name="alt" defaultValue={row.alt} maxLength={300} /></StudioForm>
      </Item>} />
    </>;
  }
  const seo = hasPermission(actor, "seo:manage");
  const checks = seo ? seoChecks((await getSettings()).seo) : undefined;
  if (module === "pages" || module === "services") {
    const args = { ...scope(query), orderBy: { title: "asc" }, include: { seo: true } } as const;
    const rows = module === "pages" ? await db.page.findMany(args) : await db.service.findMany(args);
    return <>
      <NewRecord label="Add a page"><PageEditor module={module} seo={seo} checks={checks} /></NewRecord>
      <Records rows={rows} query={query} render={(row) => <Item label={row.title} detail={displayStatus(row.status)}><PageEditor module={module} row={row} seo={seo} checks={checks} /></Item>} />
    </>;
  }
  if (module === "categories") {
    const rows = await db.category.findMany({ ...scope(query), orderBy: { name: "asc" }, include: { seo: true } });
    return <>
      <NewRecord label="Add a category"><TaxonomyEditor module={module} seo={seo} checks={checks} /></NewRecord>
      <Records rows={rows} query={query} render={(row) => <Item label={row.name} detail={displayStatus(row.type)}><TaxonomyEditor module={module} row={row} seo={seo} checks={checks} /></Item>} />
    </>;
  }
  const rows = await db.tag.findMany({ ...scope(query), orderBy: { name: "asc" } });
  return <>
    <NewRecord label="Add a tag"><TaxonomyEditor module="tags" seo={false} /></NewRecord>
    <Records rows={rows} query={query} render={(row) => <Item label={row.name} detail={row.slug}><TaxonomyEditor module="tags" row={row} seo={false} /><Remove module="tags" id={row.id} /></Item>} />
  </>;
}
