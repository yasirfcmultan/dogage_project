"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { audit, hasPermission, hashPassword, requirePermission } from "@/lib/access";
import { sanitizeContent, slugSchema } from "@/lib/content";
import { db } from "@/lib/db";
import { actionMessage, StudioError } from "./errors";
import { appType, checked, date, faqInput, field, freshId, int, navUrl, objectJson, path, publication, publishDate, required, seoInput, text, url } from "./input";
import { isModule, modules, type Module } from "./modules";

const editable = ["services", "pages", "categories", "tags", "versions", "redirects", "homepage", "advertisements", "header", "footer", "menus", "theme", "security", "seo", "analytics", "users"] as const;
type EditModule = typeof editable[number];

const validAdPlacement = z.enum(["home"]);
const validSection = z.enum(["HERO", "FEATURED", "CATEGORIES", "TRENDING_APPS", "TRENDING_GAMES", "EDITORS_CHOICE", "LATEST_APPS", "LATEST_GAMES", "UPDATED_APPS", "UPDATED_GAMES", "UPCOMING", "RECOMMENDED", "BLOG", "SERVICES", "NEWSLETTER", "ADVERTISEMENT"]);
const passwordSchema = z.string().min(16, "Use at least 16 characters.").refine((value) => Buffer.byteLength(value, "utf8") <= 72, "Password must fit in 72 UTF-8 bytes.");
const settingStrings = {
  theme: { siteName: required(80), siteTagline: text(140), siteDescription: text(350), logoUrl: url, accentColor: z.union([z.string().regex(/^#[0-9a-f]{6}$/i), z.literal("")]), contactEmail: z.union([z.email(), z.literal("")]) },
  analytics: { ga4MeasurementId: z.string().regex(/^(?:G-[A-Z0-9]{4,20})?$/), gtmContainerId: z.string().regex(/^(?:GTM-[A-Z0-9]{3,20})?$/), searchConsoleVerification: z.string().regex(/^[A-Za-z0-9_-]{0,200}$/) },
} as const;

async function savePage(tx: Prisma.TransactionClient, module: "pages" | "services", id: string, form: FormData, managesSeo: boolean) {
  const prior = id ? module === "pages" ? await tx.page.findUnique({ where: { id } }) : await tx.service.findUnique({ where: { id } }) : null;
  if (id && !prior) throw new StudioError("This page no longer exists.");
  const status = publication.parse(field(form, "status"));
  const slug = slugSchema.parse(field(form, "slug"));
  if (module === "pages" && ["admin", "api", "category", "newsletter", "403", "500"].includes(slug)) {
    throw new StudioError("This slug is reserved for a catalog route.");
  }
  const seo = managesSeo ? seoInput(form) : null;
  const publishedAt = status === "SCHEDULED" && prior?.publishedAt && field(form, "scheduledAt") === prior.publishedAt.toISOString().slice(0, 16)
    ? prior.publishedAt : publishDate(status, field(form, "scheduledAt"), prior?.publishedAt);
  const values = {
    slug, status, publishedAt, title: required(160).parse(field(form, "title")), excerpt: text(500).parse(field(form, "excerpt")),
    content: sanitizeContent(text(200000).parse(field(form, "content"))), faqs: faqInput(field(form, "faqs")),
  };
  const create = { ...values, ...(seo && { seo: { create: seo } }) };
  const update = { ...values, ...(seo && { seo: { upsert: { create: seo, update: seo } } }) };
  if (module === "pages") return id ? tx.page.update({ where: { id }, data: update }) : tx.page.create({ data: create });
  return id ? tx.service.update({ where: { id }, data: update }) : tx.service.create({ data: create });
}

async function saveNavigation(tx: Prisma.TransactionClient, module: "header" | "footer" | "menus", id: string, form: FormData) {
  if (module === "menus") {
    const key = slugSchema.parse(field(form, "key"));
    const title = required(120).parse(field(form, "title"));
    return id ? tx.navigationMenu.update({ where: { id }, data: { title } }) : tx.navigationMenu.create({ data: { key, title } });
  }
  const assignment = await tx.siteSetting.findUnique({ where: { key: `${module}MenuKey` } });
  const key = typeof assignment?.value === "string" ? assignment.value : module;
  const menu = await tx.navigationMenu.upsert({ where: { key }, create: { key, title: module === "header" ? "Main menu" : "Footer menu" }, update: {} });
  const item = id ? await tx.navigationItem.findFirst({ where: { id, menuId: menu.id } }) : null;
  if (id && !item) throw new StudioError("This menu item no longer exists.");
  const parentId = field(form, "parentId") || null;
  if (parentId) {
    const parent = await tx.navigationItem.findFirst({ where: { id: parentId, menuId: menu.id, parentId: null } });
    if (!parent || parent.id === id || (id && await tx.navigationItem.count({ where: { parentId: id } }))) {
      throw new StudioError("Choose a top-level parent without creating a deeper navigation tree.");
    }
  }
  const values = { title: required(100).parse(field(form, "title")), url: navUrl.parse(field(form, "url")), position: int(0, 1000).parse(field(form, "position")), parentId };
  return id ? tx.navigationItem.update({ where: { id }, data: values }) : tx.navigationItem.create({ data: { ...values, menuId: menu.id } });
}

async function saveSetting(tx: Prisma.TransactionClient, module: "analytics" | "theme" | "security" | "seo", form: FormData) {
  if (module === "seo") {
    const rules = z.array(z.object({ userAgent: z.string().regex(/^[a-zA-Z0-9_-]{2,64}$/), allow: z.boolean() })).max(100).parse(
      field(form, "aiCrawlerRules").split(/\r?\n/).map((line) => line.trim()).filter(Boolean).map((line) => {
        const [userAgent, action] = line.split(/\s+/);
        if (!["allow", "disallow"].includes(action)) throw new StudioError("Enter each crawler followed by allow or disallow.");
        return { userAgent, allow: action === "allow" };
      }),
    );
    const checks = objectJson(field(form, "checks"));
    if (Object.values(checks).some((item) => typeof item !== "boolean")) throw new StudioError("Each SEO check setting must be true or false.");
    const value = { description: text(300).parse(field(form, "description")), llmsEnabled: checked(form, "llmsEnabled"), aiCrawlerRules: rules, checks };
    await tx.siteSetting.upsert({ where: { key: "seo" }, update: { value }, create: { key: "seo", value } });
    return "seo";
  }
  if (module === "security") {
    const value = { publicSubmissions: checked(form, "publicSubmissions"), downloadsEnabled: checked(form, "downloadsEnabled") };
    await tx.siteSetting.upsert({ where: { key: "security" }, update: { value }, create: { key: "security", value } });
    return "security";
  }
  for (const [key, schema] of Object.entries(settingStrings[module])) {
    const value = schema.parse(field(form, key));
    await tx.siteSetting.upsert({ where: { key }, update: { value }, create: { key, value } });
  }
  if (module === "analytics") {
    const key = "firstPartyAnalytics";
    const value = checked(form, key);
    await tx.siteSetting.upsert({ where: { key }, update: { value }, create: { key, value } });
  }
  return module;
}

async function saveUser(tx: Prisma.TransactionClient, id: string, form: FormData, actorId: string, passwordHash?: string) {
  const email = z.email().max(254).parse(field(form, "email").toLowerCase());
  const name = required(120).parse(field(form, "name"));
  const key = z.enum(["ADMINISTRATOR", "EDITOR", "CONTRIBUTOR"]).parse(field(form, "role"));
  const active = checked(form, "active");
  const role = await tx.role.findUnique({ where: { key } });
  if (!role) throw new StudioError("Run the initial role seed before creating users.");
  if (id === actorId && (!active || key !== "ADMINISTRATOR")) throw new StudioError("Keep your own administrator account active.");
  const previous = id ? await tx.user.findUniqueOrThrow({ where: { id }, include: { role: true } }) : null;
  if (previous?.role.key === "ADMINISTRATOR" && previous.active && (!active || key !== "ADMINISTRATOR")) {
    const other = await tx.user.count({ where: { id: { not: id }, active: true, role: { key: "ADMINISTRATOR" } } });
    if (!other) throw new StudioError("Keep at least one active administrator.");
  }
  if (!id && !passwordHash) throw new StudioError("Enter an initial password.");
  const values = { email, name, roleId: role.id, active };
  if (id) {
    const revoke = passwordHash || checked(form, "revokeSessions") || previous?.email !== email || previous.roleId !== role.id || previous.active !== active;
    return tx.user.update({ where: { id }, data: { ...values, ...(passwordHash && { passwordHash }), ...(revoke && { sessionVersion: { increment: 1 } }) }, select: { id: true } });
  }
  return tx.user.create({ data: { ...values, passwordHash: passwordHash! }, select: { id: true } });
}

async function saveValue(tx: Prisma.TransactionClient, module: EditModule, id: string, form: FormData, actor: Awaited<ReturnType<typeof requirePermission>>, passwordHash?: string): Promise<string> {
  if (module === "analytics" || module === "seo" || module === "security" || module === "theme") return saveSetting(tx, module, form);
  if (module === "users") return (await saveUser(tx, id, form, actor.id, passwordHash)).id;
  if (module === "pages" || module === "services") return (await savePage(tx, module, id, form, hasPermission(actor, "seo:manage"))).id;
  if (module === "menus" || module === "header" || module === "footer") return (await saveNavigation(tx, module, id, form)).id;
  if (module === "categories") {
    const type = appType.parse(field(form, "type"));
    if (id && await tx.app.count({ where: { categoryId: id, type: { not: type } } })) throw new StudioError("Move the category’s entries before changing its type.");
    const values = { name: required(100).parse(field(form, "name")), slug: slugSchema.parse(field(form, "slug")), type,
      description: text(3000).parse(field(form, "description")), icon: text(80).parse(field(form, "icon")),
      color: text(30).parse(field(form, "color")) };
    const seo = hasPermission(actor, "seo:manage") ? seoInput(form) : null;
    return (id ? await tx.category.update({ where: { id }, data: { ...values, ...(seo && { seo: { upsert: { create: seo, update: seo } } }) } })
      : await tx.category.create({ data: { ...values, ...(seo && { seo: { create: seo } }) } })).id;
  }
  if (module === "tags") {
    const data = { name: required(100).parse(field(form, "name")), slug: slugSchema.parse(field(form, "slug")) };
    return (id ? await tx.tag.update({ where: { id }, data }) : await tx.tag.create({ data })).id;
  }
  if (module === "versions") {
    const appId = freshId.parse(field(form, "appId"));
    const prior = id ? await tx.appVersion.findUniqueOrThrow({ where: { id } }) : null;
    if (prior && prior.appId !== appId) throw new StudioError("Version records stay with their original listing.");
    const releasedAt = date(field(form, "releasedAt"));
    if (!releasedAt) throw new StudioError("Enter a release date.");
    const data = { appId, version: required(100).parse(field(form, "version")), releasedAt,
      sizeBytes: field(form, "sizeBytes") ? BigInt(int(0, Number.MAX_SAFE_INTEGER).parse(field(form, "sizeBytes"))) : null,
      minAndroidApi: field(form, "minAndroidApi") ? int(1, 100).parse(field(form, "minAndroidApi")) : null,
      androidRequirements: text(100).parse(field(form, "androidRequirements")), changelog: sanitizeContent(text(25000).parse(field(form, "changelog"))) };
    const version = id ? await tx.appVersion.update({ where: { id }, data }) : await tx.appVersion.create({ data });
    if (releasedAt <= new Date()) {
      await tx.app.updateMany({
        where: { id: appId, OR: [{ releaseUpdatedAt: null }, { releaseUpdatedAt: { lt: releasedAt } }] },
        data: { releaseUpdatedAt: releasedAt },
      });
    }
    return version.id;
  }
  if (module === "redirects") {
    const normalize = (value: string) => value.replace(/\/$/, "") || "/";
    const sourcePath = normalize(path.parse(field(form, "sourcePath")));
    const targetPath = normalize(path.parse(field(form, "targetPath")));
    const privatePath = /^\/(?:admin|api|_next)(?:\/|$)/;
    if (sourcePath === targetPath || privatePath.test(sourcePath) || privatePath.test(targetPath) || sourcePath === "/") {
      throw new StudioError("Choose distinct public paths and keep the homepage as a destination only.");
    }
    let current = targetPath;
    for (let depth = 0; depth < 16; depth++) {
      if (current === sourcePath) throw new StudioError("This redirect would create a loop.");
      const next = await tx.redirect.findUnique({ where: { sourcePath: current } });
      if (!next?.enabled) break;
      if (depth === 15) throw new StudioError("Redirect chains are limited to 16 hops.");
      current = next.targetPath;
    }
    const data = { sourcePath, targetPath, statusCode: Number(z.enum(["301", "302"]).parse(field(form, "statusCode"))), enabled: checked(form, "enabled") };
    return (id ? await tx.redirect.update({ where: { id }, data }) : await tx.redirect.create({ data })).id;
  }
  if (module === "homepage") {
    const type = validSection.parse(field(form, "type"));
    const data = { type, title: required(130).parse(field(form, "title")), description: text(400).parse(field(form, "description")),
      enabled: checked(form, "enabled"), position: int(0, 1000).parse(field(form, "position")), limit: int(1, 24).parse(field(form, "limit")),
      settings: objectJson(field(form, "settings")) };
    return (id ? await tx.homepageSection.update({ where: { id }, data }) : await tx.homepageSection.create({ data })).id;
  }
  const data = { name: required(100).parse(field(form, "name")), placement: validAdPlacement.parse(field(form, "placement")),
    title: required(120).parse(field(form, "title")), url: navUrl.parse(field(form, "url")),
    imageUrl: url.parse(field(form, "imageUrl")), enabled: checked(form, "enabled") };
  return (id ? await tx.advertisement.update({ where: { id }, data }) : await tx.advertisement.create({ data })).id;
}

export async function saveRecord(module: Module, id: string, _state: string, form: FormData) {
  try {
    if (!isModule(module) || !editable.includes(module as EditModule)) throw new StudioError("This Studio module does not accept edits.");
    const permission = module === "analytics" ? "settings:manage" : modules[module][1];
    const actor = await requirePermission(permission);
    if (id) freshId.parse(id);
    const password = module === "users" ? form.get("password") : null;
    const passwordHash = password ? await hashPassword(passwordSchema.parse(password)) : undefined;
    await db.$transaction(async (tx) => {
      const recordId = await saveValue(tx, module as EditModule, id, form, actor, passwordHash);
      await audit(actor, id ? "record.update" : "record.save", module, recordId, {}, tx);
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    return actionMessage(error);
  }
  revalidatePath("/", "layout");
  return "Saved changes.";
}

export async function removeRecord(module: "header" | "footer" | "menus" | "tags" | "redirects" | "advertisements", id: string) {
  try {
    if (!["header", "footer", "menus", "tags", "redirects", "advertisements"].includes(module)) throw new StudioError("This record cannot be removed.");
    const actor = await requirePermission(modules[module][1]);
    freshId.parse(id);
    await db.$transaction(async (tx) => {
      if (module === "header" || module === "footer") {
        const assignment = await tx.siteSetting.findUnique({ where: { key: `${module}MenuKey` } });
        const key = typeof assignment?.value === "string" ? assignment.value : module;
        const result = await tx.navigationItem.deleteMany({ where: { id, menu: { key } } });
        if (!result.count) throw new StudioError("This menu item no longer exists.");
      } else if (module === "menus") {
        const assigned = await tx.siteSetting.findMany({ where: { key: { in: ["headerMenuKey", "footerMenuKey"] } }, select: { value: true } });
        const protectedKeys = ["header", "footer", ...assigned.flatMap(({ value }) => typeof value === "string" ? [value] : [])];
        const result = await tx.navigationMenu.deleteMany({ where: { id, key: { notIn: protectedKeys } } });
        if (!result.count) throw new StudioError("The header and footer menu definitions are required.");
      } else if (module === "tags") await tx.tag.delete({ where: { id } });
      else if (module === "redirects") await tx.redirect.delete({ where: { id } });
      else await tx.advertisement.delete({ where: { id } });
      await audit(actor, "record.delete", module, id, {}, tx);
    });
  } catch (error) {
    return actionMessage(error);
  }
  revalidatePath("/", "layout");
  return "Saved removal.";
}

export async function assignMenu(location: "header" | "footer", _state: string, form: FormData) {
  try {
    const actor = await requirePermission("settings:manage");
    const placement = z.enum(["header", "footer"]).parse(location);
    const value = slugSchema.parse(field(form, "menuKey"));
    const key = `${placement}MenuKey`;
    await db.$transaction(async (tx) => {
      const menu = await tx.navigationMenu.findUnique({ where: { key: value } });
      if (!menu) throw new StudioError("Choose an existing menu.");
      await tx.siteSetting.upsert({ where: { key }, create: { key, value }, update: { value } });
      await audit(actor, "menu.assign", "NavigationMenu", menu.id, { placement }, tx);
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    return actionMessage(error);
  }
  revalidatePath("/", "layout");
  return "Saved menu assignment.";
}

export async function moderate(module: string, id: string, _state: string, form: FormData) {
  try {
    const actor = await requirePermission("moderation:manage");
    freshId.parse(id);
    await db.$transaction(async (tx) => {
      if (module === "comments" || module === "reviews") {
        const status = z.enum(["PENDING", "APPROVED", "REJECTED"]).parse(field(form, "status"));
        if (module === "comments") await tx.comment.update({ where: { id }, data: { status } });
        else await tx.review.update({ where: { id }, data: { status } });
      } else if (module === "newsletters") {
        await tx.newsletterSubscription.update({ where: { id }, data: { unsubscribedAt: new Date() } });
      } else {
        const status = z.enum(["NEW", "IN_PROGRESS", "RESOLVED"]).parse(field(form, "status"));
        if (module === "app-requests") await tx.appRequest.update({ where: { id }, data: { status } });
        else if (module === "contact-submissions") await tx.contactSubmission.update({ where: { id }, data: { status } });
        else if (module === "issue-reports") await tx.issueReport.update({ where: { id }, data: { status } });
        else throw new StudioError("This record cannot be moderated.");
      }
      await audit(actor, "record.moderate", module, id, {}, tx);
    });
  } catch (error) {
    return actionMessage(error);
  }
  revalidatePath("/", "layout");
  return "Saved status.";
}
