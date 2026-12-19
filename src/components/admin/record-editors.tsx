import type { Advertisement, AppVersion, Category, HomepageSection, NavigationItem, NavigationMenu, Page, Redirect, Role, SeoMetadata, Service, Tag, User } from "@prisma/client";
import { Area, Check, Field, SelectField, options, statuses, utcValue } from "./fields";
import { RichEditor } from "./editor";
import { StudioForm } from "./form";
import { SeoFields } from "./seo-fields";
import { removeRecord, saveRecord } from "@/lib/admin/records";
import { analyzeSeo, type SeoAnalysisInput } from "@/lib/seo-analysis";

const sectionTypes = ["HERO", "FEATURED", "CATEGORIES", "TRENDING_APPS", "TRENDING_GAMES", "EDITORS_CHOICE", "LATEST_APPS", "LATEST_GAMES", "UPDATED_APPS", "UPDATED_GAMES", "UPCOMING", "RECOMMENDED", "BLOG", "SERVICES", "NEWSLETTER", "ADVERTISEMENT"];

export function PageEditor({ module, row, seo, checks }: { module: "pages" | "services"; row?: (Page | Service) & { seo: SeoMetadata | null }; seo: boolean; checks?: SeoAnalysisInput["checks"] }) {
  const faqs = Array.isArray(row?.faqs) ? row.faqs.flatMap((faq) => faq && typeof faq === "object" && !Array.isArray(faq) && typeof faq.question === "string" && typeof faq.answer === "string" ? [`${faq.question} | ${faq.answer}`] : []).join("\n") : "";
  return <StudioForm action={saveRecord.bind(null, module, row?.id ?? "")} label={row ? "Save changes" : "Create page"}>
    <Field label="Title" name="title" defaultValue={row?.title} required maxLength={160} />
    <Field label="Slug" name="slug" defaultValue={row?.slug} required maxLength={120} />
    <Area label="Introduction" name="excerpt" defaultValue={row?.excerpt} maxLength={500} />
    <h3>Page content</h3><RichEditor initial={row?.content} />
    <Area label="FAQs, one question | answer pair per line" name="faqs" defaultValue={faqs} />
    <div className="studio-grid">
      <SelectField label="Publication status" name="status" defaultValue={row?.status ?? "DRAFT"}>{options(statuses)}</SelectField>
      <Field label="Scheduled publication in UTC" type="datetime-local" name="scheduledAt" defaultValue={utcValue(row?.publishedAt)} />
    </div>
    {seo && <SeoFields record={row?.seo} fallbackSlug={row?.slug} fallbackContent={row?.content} checks={checks} />}
  </StudioForm>;
}

export function TaxonomyEditor({ module, row, seo, checks }: { module: "categories" | "tags"; row?: (Category & { seo: SeoMetadata | null }) | Tag; seo: boolean; checks?: SeoAnalysisInput["checks"] }) {
  const category = row && "type" in row ? row : undefined;
  return <StudioForm action={saveRecord.bind(null, module, row?.id ?? "")} label={row ? "Save changes" : "Create"}>
    <Field label="Name" name="name" defaultValue={row?.name} required maxLength={100} />
    <Field label="Slug" name="slug" defaultValue={row?.slug} required maxLength={120} />
    {module === "categories" && <>
      <div className="studio-grid">
        <SelectField label="Catalog type" name="type" defaultValue={category?.type ?? "APP"}>{options([["APP", "Apps"], ["GAME", "Games"]])}</SelectField>
        <Field label="Icon key" name="icon" defaultValue={category?.icon} maxLength={80} />
        <Field label="Color key" name="color" defaultValue={category?.color} maxLength={30} />
      </div>
      <Area label="Category description" name="description" defaultValue={category?.description} maxLength={3000} />
      {seo && <SeoFields record={category?.seo} fallbackSlug={category?.slug} fallbackContent={category?.description} checks={checks} />}
    </>}
  </StudioForm>;
}

export function VersionEditor({ row, apps, selected }: { row?: AppVersion; apps: [string, string][]; selected?: string }) {
  return <StudioForm action={saveRecord.bind(null, "versions", row?.id ?? "")} label={row ? "Save version" : "Add version"}>
    <SelectField label="App or game" name="appId" defaultValue={row?.appId ?? selected} required><option value="">Choose a listing</option>{options(apps)}</SelectField>
    <div className="studio-grid">
      <Field label="Version number" name="version" defaultValue={row?.version} required maxLength={100} />
      <Field label="Release time in UTC" name="releasedAt" type="datetime-local" defaultValue={utcValue(row?.releasedAt)} required />
      <Field label="File size in bytes" name="sizeBytes" type="number" min={0} defaultValue={row?.sizeBytes?.toString()} />
      <Field label="Minimum Android API" name="minAndroidApi" type="number" min={1} max={100} defaultValue={row?.minAndroidApi ?? ""} />
      <Field label="Android requirements" name="androidRequirements" defaultValue={row?.androidRequirements} maxLength={100} />
    </div>
    <Area label="Version release notes" name="changelog" defaultValue={row?.changelog} />
  </StudioForm>;
}

export function RedirectEditor({ row, source }: { row?: Redirect; source?: string }) {
  return <StudioForm action={saveRecord.bind(null, "redirects", row?.id ?? "")} label={row ? "Save redirect" : "Create redirect"}>
    <Field label="Old path" name="sourcePath" defaultValue={row?.sourcePath ?? source} required placeholder="/old-location" />
    <Field label="Destination path" name="targetPath" defaultValue={row?.targetPath} required placeholder="/new-location" />
    <SelectField label="Response" name="statusCode" defaultValue={String(row?.statusCode ?? 301)}>{options([["301", "301 permanent"], ["302", "302 temporary"]])}</SelectField>
    <Check label="Enabled" name="enabled" defaultChecked={row?.enabled ?? true} />
  </StudioForm>;
}

export function SectionEditor({ row }: { row?: HomepageSection }) {
  return <StudioForm action={saveRecord.bind(null, "homepage", row?.id ?? "")}>
    <div className="studio-grid">
      <SelectField label="Section" name="type" defaultValue={row?.type}>{options(sectionTypes)}</SelectField>
      <Field label="Order" name="position" type="number" min={0} max={1000} defaultValue={row?.position ?? 0} />
      <Field label="Item limit" name="limit" type="number" min={1} max={24} defaultValue={row?.limit ?? 6} />
    </div>
    <Field label="Section title" name="title" defaultValue={row?.title} required />
    <Area label="Section description" name="description" defaultValue={row?.description} />
    <Area label="Section configuration (JSON)" name="settings" defaultValue={row ? JSON.stringify(row.settings, null, 2) : "{}"} />
    <Check label="Show this section" name="enabled" defaultChecked={row?.enabled ?? true} />
  </StudioForm>;
}

export function AdEditor({ row }: { row?: Advertisement }) {
  return <StudioForm action={saveRecord.bind(null, "advertisements", row?.id ?? "")}>
    <Field label="Placement name" name="name" defaultValue={row?.name} required />
    <SelectField label="Placement" name="placement" defaultValue={row?.placement ?? "home"}>{options([["home", "Homepage"]])}</SelectField>
    <Field label="Visible label" name="title" defaultValue={row?.title} required />
    <Field label="Destination URL" name="url" defaultValue={row?.url} required />
    <Field label="Image URL" name="imageUrl" defaultValue={row?.imageUrl} />
    <Check label="Enable this advertisement" name="enabled" defaultChecked={row?.enabled ?? false} />
  </StudioForm>;
}

export function MenuEditor({ row }: { row?: NavigationMenu }) {
  return <StudioForm action={saveRecord.bind(null, "menus", row?.id ?? "")}>
    <Field label="Menu key" name="key" defaultValue={row?.key} readOnly={Boolean(row)} required />
    <Field label="Menu title" name="title" defaultValue={row?.title} required />
  </StudioForm>;
}

export function NavigationEditor({ module, row, top }: { module: "header" | "footer"; row?: NavigationItem; top: [string, string][] }) {
  return <StudioForm action={saveRecord.bind(null, module, row?.id ?? "")}>
    <Field label="Link label" name="title" defaultValue={row?.title} required />
    <Field label="Destination" name="url" defaultValue={row?.url} required />
    <Field label="Order" name="position" type="number" min={0} max={1000} defaultValue={row?.position ?? 0} />
    <SelectField label="Parent link" name="parentId" defaultValue={row?.parentId ?? ""}><option value="">Top-level link</option>{options(top.filter(([id]) => id !== row?.id))}</SelectField>
  </StudioForm>;
}

type StaffRecord = Pick<User, "id" | "name" | "email" | "active"> & { role: Pick<Role, "key"> };
export function UserEditor({ row }: { row?: StaffRecord }) {
  return <StudioForm action={saveRecord.bind(null, "users", row?.id ?? "")}>
    <Field label="Name" name="name" defaultValue={row?.name} required />
    <Field label="Email" name="email" type="email" defaultValue={row?.email} required />
    <SelectField label="Staff role" name="role" defaultValue={row?.role.key ?? "CONTRIBUTOR"}>{options(["ADMINISTRATOR", "EDITOR", "CONTRIBUTOR"])}</SelectField>
    <Field label={row ? "New password (optional)" : "Initial password"} name="password" type="password" minLength={16} maxLength={72} required={!row} autoComplete="new-password" />
    <Check label="Account active" name="active" defaultChecked={row?.active ?? true} />
    {row && <Check label="Revoke current sessions" name="revokeSessions" />}
  </StudioForm>;
}

export function Remove({ module, id }: { module: "header" | "footer" | "menus" | "tags" | "redirects" | "advertisements"; id: string }) {
  return <details><summary>Remove record</summary>
    <StudioForm action={removeRecord.bind(null, module, id)} label="Confirm removal">
      <p>{module === "header" || module === "footer" ? "Removing this link also removes its submenu links." : "Remove this record from the site."}</p>
    </StudioForm>
  </details>;
}

const settingAsObject = (value: unknown) => value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
export const seoChecks = (value: unknown): SeoAnalysisInput["checks"] => Object.fromEntries(Object.entries(settingAsObject(settingAsObject(value).checks)).filter(([, enabled]) => typeof enabled === "boolean"));

export function SettingsEditor({ module, settings }: { module: "theme" | "security" | "seo" | "analytics"; settings: Record<string, unknown> }) {
  const value = (key: string) => typeof settings[key] === "string" ? settings[key] as string : "";
  const security = settingAsObject(settings.security);
  const seo = settingAsObject(settings.seo);
  const crawlerRules = Array.isArray(seo.aiCrawlerRules) ? seo.aiCrawlerRules.flatMap((candidate: unknown) => {
    const rule = settingAsObject(candidate);
    return typeof rule.userAgent === "string" ? [`${rule.userAgent} ${rule.allow ? "allow" : "disallow"}`] : [];
  }).join("\n") : "";
  return <StudioForm action={saveRecord.bind(null, module, "")}>
    {module === "theme" && <>
      <Field label="Website name" name="siteName" defaultValue={value("siteName") || "Droidfield"} required />
      <Field label="Tagline" name="siteTagline" defaultValue={value("siteTagline")} />
      <Area label="Website description" name="siteDescription" defaultValue={value("siteDescription")} />
      <Field label="Logo image URL" name="logoUrl" defaultValue={value("logoUrl")} />
      <Field label="Accent color in hex" name="accentColor" defaultValue={value("accentColor")} placeholder="#c7f464" />
      <Field label="Public contact email" name="contactEmail" defaultValue={value("contactEmail")} type="email" />
    </>}
    {module === "security" && <>
      <p>Pause intake or download link issuance while you investigate an operational issue.</p>
      <Check label="Accept public submissions" name="publicSubmissions" defaultChecked={security.publicSubmissions !== false} />
      <Check label="Issue public download links" name="downloadsEnabled" defaultChecked={security.downloadsEnabled !== false} />
      <p className="studio-muted">Proxy trust, session secret and malware scanner configuration are controlled by the deployment environment.</p>
    </>}
    {module === "analytics" && <>
      <p>Page views and external analytics tags begin after the visitor opts in.</p>
      <Check label="Collect aggregate page views in Droidfield" name="firstPartyAnalytics" defaultChecked={settings.firstPartyAnalytics === true} />
      <Field label="Google Analytics 4 measurement ID" name="ga4MeasurementId" defaultValue={value("ga4MeasurementId")} />
      <Field label="Google Tag Manager container ID" name="gtmContainerId" defaultValue={value("gtmContainerId")} />
      <Field label="Search Console verification token" name="searchConsoleVerification" defaultValue={value("searchConsoleVerification")} />
    </>}
    {module === "seo" && <>
      <Field label="Crawler guide description" name="description" defaultValue={typeof seo.description === "string" ? seo.description : ""} />
      <Check label="Publish llms.txt" name="llmsEnabled" defaultChecked={seo.llmsEnabled === true} />
      <Area label="AI crawler rules, one crawler and allow or disallow per line" name="aiCrawlerRules" defaultValue={crawlerRules} />
      <Area label="SEO check overrides (JSON)" name="checks" defaultValue={JSON.stringify({ ...Object.fromEntries(analyzeSeo({}).checks.map(({ id }) => [id, true])), ...seoChecks(seo) }, null, 2)} />
    </>}
  </StudioForm>;
}
