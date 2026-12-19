import { BookOpen, CalendarDays, Download, ExternalLink, FileText, Flag, Gamepad2, Smartphone, Star } from "lucide-react";
import Link from "next/link";
import { db } from "@/lib/db";
import { canDownload, toOfficialUrl } from "@/lib/download-policy";
import { absoluteUrl } from "@/lib/seo";
import { appCardInclude, appHref, appIsPublic, formatBytes, formatDate, publicImage, published, readFaqs, type AppDetail } from "@/lib/site";
import { Breadcrumbs, FaqList, PageIntro, RichText, Schema, type Crumb } from "./content";
import { DownloadButton } from "./download-button";
import { PublicForm } from "./public-form";
import { AppCard, AppIcon, EmptyState, SiteImage } from "./visuals";

type Version = AppDetail["versions"][number];

function availableFiles(app: AppDetail, version: Version) {
  return version.downloads.filter((file) => canDownload(file, app));
}

function officialSource(app: AppDetail) {
  return toOfficialUrl(app.officialUrl) ?? undefined;
}

function officialDownloadPath(app: AppDetail) {
  return `/api/downloads/official/${encodeURIComponent(app.id)}`;
}

function appCrumbs(app: AppDetail, alternate?: { title: string; path: string }): Crumb[] {
  const path = appHref(app);
  return [
    { title: app.type === "GAME" ? "Games" : "Apps", path: app.type === "GAME" ? "/games" : "/apps" },
    { title: app.post.seo?.breadcrumbTitle || app.name, path },
    ...(alternate ? [alternate] : []),
  ];
}

function safeReviews(app: AppDetail) {
  return app.reviews.filter((review) => review.rating >= 1 && review.rating <= 5);
}

async function relatedApps(app: AppDetail) {
  const config = {
    include: appCardInclude,
    take: 6,
    orderBy: [{ releaseUpdatedAt: { sort: "desc" as const, nulls: "last" as const } }, { id: "asc" as const }],
  };
  const visibility = { id: { not: app.id }, post: published(), upcoming: false };
  const curated = await db.app.findMany({
    ...config,
    where: { ...visibility, relatedTo: { some: { id: app.id } } },
  });
  if (curated.length) return curated;
  return db.app.findMany({
    ...config,
    where: { ...visibility, type: app.type, ...(app.categoryId && { categoryId: app.categoryId }) },
  });
}

function VersionsList({ app, versions, allowDownload }: { app: AppDetail; versions: Version[]; allowDownload: boolean }) {
  if (!versions.length) return <p className="muted">Version information has not been published.</p>;
  return <ol className="version-list">{versions.map((version) => {
    const size = formatBytes(version.sizeBytes);
    const date = formatDate(version.releasedAt);
    return <li key={version.id}>
      <div className="version-token"><FileText size={20} aria-hidden="true" /></div>
      <div>
        <strong>Version {version.version}</strong>
        <div className="version-meta">
          {date && <time dateTime={version.releasedAt?.toISOString()}>{date}</time>}
          {size && <span>{size}</span>}
          {version.androidRequirements && <span>{version.androidRequirements}</span>}
        </div>
        {version.changelog && <p>{version.changelog}</p>}
      </div>
      {allowDownload && availableFiles(app, version).length > 0 && <Link className="button secondary" href={`${appHref(app)}/download#version-${version.id}`}>Download options</Link>}
    </li>;
  })}</ol>;
}

function sourceLink(href: string, text: string) {
  return <a className="button secondary" href={href} rel="noopener"><ExternalLink size={17} />{text}</a>;
}

export async function AppDetailView({ app }: { app: AppDetail }) {
  const publishedApp = appIsPublic(app);
  const recommendations = publishedApp ? await relatedApps(app) : [];
  const newest = app.versions[0];
  const source = officialSource(app);
  const hasFiles = publishedApp && app.versions.some((version) => availableFiles(app, version).length > 0);
  const path = appHref(app);
  const screenshots = app.screenshots.map(publicImage).filter((url): url is string => Boolean(url));
  const cover = publicImage(app.post.featuredImageUrl);
  const editor = app.post.byline || app.post.author?.name;
  const reviews = safeReviews(app);
  const date = formatDate(app.releaseUpdatedAt ?? app.post.updatedAt);
  const facts = [
    ["Developer", app.developer], ["Publisher", app.publisher], ["Package name", app.packageName],
    ["Current version", newest?.version], ["Android required", newest?.androidRequirements || app.androidRequirements],
    ["File size", formatBytes(newest?.sizeBytes)], ["Released", formatDate(app.releaseDate)],
    ["Last updated", date], ["License", app.license],
  ].filter((row): row is [string, string] => Boolean(row[1]));
  return <div className="container page-content">
    <Breadcrumbs crumbs={appCrumbs(app)} />
    {!publishedApp && <p className="preview-notice" role="status">Editorial preview · Scheduled or unpublished content</p>}
    <div className="detail-hero">
      <div className="detail-hero-main">
        <AppIcon app={app} size={92} />
        <div>
          <p className="detail-kicker">
            {app.type === "GAME" ? <Gamepad2 size={16} /> : <Smartphone size={16} />}
            {app.category ? <Link href={`/category/${app.category.slug}`}>{app.category.name}</Link> : app.type === "GAME" ? "Android game" : "Android app"}
            {app.upcoming && <span className="label-chip">Upcoming</span>}
          </p>
          <h1>{app.post.title}</h1>
          {app.developer && <p className="app-byline">{app.developer}{newest && ` · Version ${newest.version}`}</p>}
        </div>
      </div>
      {app.post.excerpt && <p className="detail-summary">{app.post.excerpt}</p>}
      {publishedApp && <div className="detail-actions">
        {hasFiles && <Link className="button primary" href={`${path}/download`}><Download size={18} />Download options</Link>}
        {source && sourceLink(officialDownloadPath(app), "Official source")}
        <Link className="button quiet" href={`/report-issue?url=${encodeURIComponent(absoluteUrl(path))}`}><Flag size={17} />Report an issue</Link>
      </div>}
    </div>
    {publishedApp && <Schema data={{
      "@context": "https://schema.org", "@type": "SoftwareApplication", name: app.name, url: absoluteUrl(path),
      operatingSystem: "Android", applicationCategory: app.type === "GAME" ? "GameApplication" : app.category?.name,
      description: app.post.excerpt || undefined, softwareVersion: newest?.version, softwareRequirements: app.androidRequirements || undefined,
      author: app.developer ? { "@type": "Organization", name: app.developer } : undefined,
      sameAs: source, screenshot: screenshots.length ? screenshots.map((image) => absoluteUrl(image)) : undefined,
    }} />}
    <div className="detail-layout">
      <article className="detail-main">
        {cover && <SiteImage className="article-image app-feature-image" src={cover} alt="" width={960} height={420}
          sizes="(max-width: 640px) 100vw, 800px" />}
        {screenshots.length > 0 && <section className="detail-panel" aria-labelledby="screenshots-heading">
          <h2 id="screenshots-heading">Screenshots</h2>
          <div className="screenshot-gallery">{screenshots.map((image, index) => <a href={image} key={`${image}-${index}`}>
            <SiteImage src={image} alt={`${app.name} screenshot ${index + 1}`} width={300} height={480} loading="lazy" />
          </a>)}</div>
        </section>}
        {app.post.content && <section className="detail-panel" aria-labelledby="overview-heading">
          <h2 id="overview-heading">Overview</h2>
          <RichText html={app.post.content} />
        </section>}
        {app.features.length > 0 && <section className="detail-panel" aria-labelledby="features-heading">
          <h2 id="features-heading">Features</h2><ul className="detail-list">{app.features.map((item, index) => <li key={index}>{item}</li>)}</ul>
        </section>}
        {(newest?.changelog || app.changelog) && <section className="detail-panel" aria-labelledby="changelog-heading">
          <h2 id="changelog-heading">What’s new</h2><p className="pre-line">{newest?.changelog || app.changelog}</p>
        </section>}
        {app.installation && <section className="detail-panel" aria-labelledby="installation-heading">
          <h2 id="installation-heading">Installation guide</h2><p className="pre-line">{app.installation}</p>
        </section>}
        <section className="detail-panel" aria-labelledby="versions-heading">
          <div className="detail-section-heading"><h2 id="versions-heading">Version history</h2>
            {publishedApp && app.versions.length > 0 && <Link className="text-link" href={`${path}/versions`}>All versions</Link>}
          </div>
          <VersionsList app={app} versions={app.versions.slice(0, 3)} allowDownload={publishedApp} />
        </section>
        <FaqList faqs={readFaqs(app.faqs)} />
        {publishedApp && <section className="detail-panel" aria-labelledby="reviews-heading">
          <h2 id="reviews-heading">User reviews</h2>
          {reviews.length ? <ul className="responses">{reviews.map((review) => <li key={review.id}>
            <strong>{review.name}</strong>
            <span className="response-meta"><Star size={15} aria-hidden="true" />{review.rating} / 5 · {formatDate(review.createdAt)}</span>
            {review.body && <p>{review.body}</p>}
          </li>)}</ul> : <p className="muted">No reviews have been published yet.</p>}
          <details className="review-form"><summary>Write a review</summary>
            <PublicForm kind="review" defaults={{ appId: app.id }} />
          </details>
        </section>}
        {publishedApp && <section className="detail-panel" aria-labelledby="app-discussion-heading">
          <h2 id="app-discussion-heading">Discussion</h2>
          {app.post.comments.length > 0 && <ul className="responses">{app.post.comments.map((comment) => <li key={comment.id}>
            <strong>{comment.name}</strong>
            <time className="response-meta" dateTime={comment.createdAt.toISOString()}>{formatDate(comment.createdAt)}</time>
            <p>{comment.body}</p>
          </li>)}</ul>}
          <details className="review-form"><summary>Leave a comment</summary>
            <PublicForm kind="comment" defaults={{ postId: app.post.id }} />
          </details>
        </section>}
      </article>
      <aside className="detail-aside">
        <section className="detail-panel" aria-labelledby="information-heading">
          <h2 id="information-heading"><CalendarDays size={20} /> App information</h2>
          {facts.length ? <table className="app-facts"><tbody>{facts.map(([title, value]) => <tr key={title}><th scope="row">{title}</th><td>{value}</td></tr>)}</tbody></table>
            : <p className="muted">Specifications will appear when available.</p>}
          {editor && <p className="muted">Listing by {editor}</p>}
          {app.sourceUrl?.startsWith("https://") && publicImage(app.sourceUrl) && <a className="text-link" href={app.sourceUrl} rel="noopener"><ExternalLink size={15} />Source reference</a>}
          {publishedApp && Number(app.downloadCount) > 0 && <p className="muted">{app.downloadCount.toLocaleString("en")} recorded downloads</p>}
        </section>
        {app.post.tags.length > 0 && <section className="detail-panel" aria-label="Tags">
          <ul className="tag-list">{app.post.tags.map((tag) => <li key={tag.id}><Link href={`/search?q=${encodeURIComponent(tag.name)}`}>{tag.name}</Link></li>)}</ul>
        </section>}
      </aside>
    </div>
    {recommendations.length > 0 && <section className="home-section" aria-labelledby="related-heading">
      <div className="section-heading"><h2 id="related-heading">Related {app.type === "GAME" ? "games" : "apps"}</h2></div>
      <div className="app-grid">{recommendations.map((item) => <AppCard app={item} key={item.id} />)}</div>
    </section>}
  </div>;
}

export function VersionsView({ app }: { app: AppDetail }) {
  const path = `${appHref(app)}/versions`;
  return <div className="container page-content narrow">
    <Breadcrumbs crumbs={appCrumbs(app, { title: "Version history", path })} />
    <PageIntro title={`${app.name} version history`} description="Compare release dates, compatibility information and release notes." />
    <div className="detail-panel"><VersionsList app={app} versions={app.versions} allowDownload /></div>
    <Link className="text-link" href={appHref(app)}><BookOpen size={17} />Back to app overview</Link>
  </div>;
}

export function DownloadView({ app, error }: { app: AppDetail; error?: string }) {
  const path = `${appHref(app)}/download`;
  const source = officialSource(app);
  const releases = app.versions.map((version) => ({ version, files: availableFiles(app, version) })).filter(({ files }) => files.length);
  return <div className="container page-content narrow">
    <Breadcrumbs crumbs={appCrumbs(app, { title: "Download", path })} />
    <PageIntro title={`Download ${app.name}`} description="Choose an available release or visit the developer’s official source." />
    {error && <p className="form-error" role="alert">This download could not be prepared. Please try again or report the issue.</p>}
    {releases.length ? releases.map(({ version, files }) => <section className="detail-panel download-panel" key={version.id} id={`version-${version.id}`}>
      <h2>Version {version.version}</h2>
      {files.map((file) => <div className="download-entry" key={file.id}>
        <div><strong>{file.kind === "EXTERNAL" ? "Developer’s official source" : "Authorized APK"}</strong>
          {file.kind === "HOSTED" && <p className="muted">{file.fileName}</p>}
          {formatBytes(file.sizeBytes) && <p className="muted">{formatBytes(file.sizeBytes)}</p>}
          {file.sha256 && <details><summary>SHA-256 checksum</summary><code>{file.sha256}</code></details>}
        </div>
        <DownloadButton id={file.id} external={file.kind === "EXTERNAL"} />
      </div>)}
    </section>) : <EmptyState title="No files are available from this catalog" />}
    <div className="detail-actions">
      {source && sourceLink(officialDownloadPath(app), "Visit developer source")}
      <Link className="button quiet" href={`/report-issue?url=${encodeURIComponent(absoluteUrl(path))}`}><Flag size={17} />Report an issue</Link>
    </div>
  </div>;
}
