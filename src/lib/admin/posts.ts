"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { audit, hasPermission, requirePermission } from "@/lib/access";
import { sanitizeContent } from "@/lib/content";
import { db } from "@/lib/db";
import { actionMessage, StudioError } from "./errors";
import { appType, checked, date, faqInput, field, freshId, int, lines, postInput, publishDate, required, seoInput, text, url, web } from "./input";

function catalogInput(form: FormData) {
  const packageName = field(form, "packageName");
  return {
    name: required(160).parse(field(form, "name")),
    type: appType.parse(field(form, "kind")),
    packageName: packageName ? z.string().max(200).regex(/^[A-Za-z]\w*(?:\.[A-Za-z]\w*)+$/, "Use an Android package identifier.").parse(packageName) : null,
    developer: text(160).parse(field(form, "developer")), publisher: text(160).parse(field(form, "publisher")),
    categoryId: field(form, "categoryId") ? freshId.parse(field(form, "categoryId")) : null,
    androidRequirements: text(100).parse(field(form, "androidRequirements")),
    minAndroidApi: field(form, "minAndroidApi") ? int(1, 100).parse(field(form, "minAndroidApi")) : null,
    releaseDate: date(field(form, "releaseDate")), releaseUpdatedAt: date(field(form, "releaseUpdatedAt")),
    iconUrl: url.parse(field(form, "iconUrl")), screenshots: z.array(url).max(20).parse(lines(field(form, "screenshots"))),
    features: z.array(required(300)).max(35).parse(lines(field(form, "features"))),
    installation: sanitizeContent(text(25000).parse(field(form, "installation"))),
    changelog: sanitizeContent(text(25000).parse(field(form, "changelog"))),
    faqs: faqInput(field(form, "faqs")), officialUrl: web.parse(field(form, "officialUrl")),
    sourceUrl: web.parse(field(form, "sourceUrl")), license: text(200).parse(field(form, "license")),
    featured: checked(form, "featured"), editorsChoice: checked(form, "editorsChoice"),
    recommended: checked(form, "recommended"), upcoming: checked(form, "upcoming"),
  };
}

const editInclude = { app: { include: { relatedApps: { select: { id: true } } } }, seo: true, tags: { select: { id: true } } } satisfies Prisma.PostInclude;

function revisionSnapshot(record: Prisma.PostGetPayload<{ include: typeof editInclude }>): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(record)) as Prisma.InputJsonValue;
}

function invalidate() {
  revalidatePath("/", "layout");
}

export async function savePost(id: string, _state: string, form: FormData) {
  let savedId = id;
  try {
    const actor = await requirePermission("catalog:edit");
    const publisher = hasPermission(actor, "catalog:publish");
    const fields = postInput.parse({
      title: field(form, "title"), slug: field(form, "slug"), excerpt: field(form, "excerpt"),
      content: field(form, "content"), featuredImageUrl: field(form, "featuredImageUrl"), status: publisher ? field(form, "status") : "DRAFT",
    });
    const kind = z.enum(["APP", "GAME", "BLOG"]).parse(field(form, "kind"));
    const tagIds = z.array(freshId).max(25).parse(form.getAll("tags"));
    const appFields = kind === "BLOG" ? null : catalogInput(form);
    const relatedIds = z.array(freshId).max(15).parse(form.getAll("relatedApps"));
    const byline = text(160).parse(field(form, "byline"));
    savedId = await db.$transaction(async (tx) => {
      const previous = id ? await tx.post.findUnique({ where: { id }, include: editInclude }) : null;
      if (id && !previous) throw new StudioError("This post no longer exists.");
      if (previous && !publisher && (previous.authorId !== actor.id || previous.status !== "DRAFT")) {
        throw new StudioError("Contributors can edit their own drafts.");
      }
      if (previous && kind !== (previous.app?.type ?? "BLOG")) throw new StudioError("The post type was set when the post was created.");
      if (appFields?.categoryId) {
        const category = await tx.category.findUnique({ where: { id: appFields.categoryId } });
        if (category?.type !== appFields.type) throw new StudioError("Choose a category for this post type.");
      }
      if (appFields && ["PUBLISHED", "SCHEDULED"].includes(fields.status)
        && (!appFields.developer || !appFields.sourceUrl || (!appFields.officialUrl && !appFields.upcoming))) {
        throw new StudioError("Add a developer, source reference and official destination before publishing.");
      }
      if (previous?.app && relatedIds.includes(previous.app.id)) throw new StudioError("A post cannot be related to itself.");
      const canAuthorize = hasPermission(actor, "downloads:manage");
      const authorizationNote = canAuthorize ? text(4000).parse(field(form, "authorizationNote")) : previous?.app?.authorizationNote ?? "";
      const approved = canAuthorize ? checked(form, "distributionVerified") : Boolean(previous?.app?.distributionVerifiedAt);
      if (approved && !authorizationNote) throw new StudioError("Document distribution permission before approving hosted files.");
      const seo = hasPermission(actor, "seo:manage") ? seoInput(form) : null;
      const appData = appFields && {
        ...appFields, authorizationNote,
        distributionVerifiedAt: approved ? previous?.app?.distributionVerifiedAt ?? new Date() : null,
        relatedApps: { set: relatedIds.map((relatedId) => ({ id: relatedId })) },
      };
      const data = {
        ...fields, byline, content: sanitizeContent(fields.content),
        publishedAt: fields.status === "SCHEDULED" && previous?.publishedAt
          && field(form, "scheduledAt") === previous.publishedAt.toISOString().slice(0, 16)
          ? previous.publishedAt : publishDate(fields.status, field(form, "scheduledAt"), previous?.publishedAt),
      };
      const tagConnections = tagIds.map((tagId) => ({ id: tagId }));
      let record;
      if (previous) {
        await tx.postRevision.create({ data: { postId: previous.id, authorId: actor.id, snapshot: revisionSnapshot(previous) } });
        record = await tx.post.update({ where: { id: previous.id }, data: {
          ...data, tags: { set: tagConnections },
          ...(appData && { app: { update: appData } }),
          ...(seo && { seo: { upsert: { create: seo, update: seo } } }),
        } });
      } else {
        record = await tx.post.create({ data: {
          ...data, authorId: actor.id, tags: { connect: tagConnections },
          ...(appData && { app: { create: { ...appData, relatedApps: { connect: relatedIds.map((relatedId) => ({ id: relatedId })) } } } }),
          ...(seo && { seo: { create: seo } }),
        } });
      }
      await audit(actor, previous ? "post.update" : "post.create", "Post", record.id, { status: fields.status }, tx);
      return record.id;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    return actionMessage(error);
  }
  invalidate();
  if (!id) redirect(`/admin/posts/${savedId}`);
  return "Saved post.";
}

export async function duplicatePost(id: string) {
  let copyId;
  try {
    const actor = await requirePermission("catalog:publish");
    copyId = await db.$transaction(async (tx) => {
      const original = await tx.post.findUnique({ where: { id }, include: editInclude });
      if (!original) throw new StudioError("This post no longer exists.");
      const app = original.app;
      const replica = await tx.post.create({ data: {
        title: `${original.title.slice(0, 152)} (copy)`, slug: `${original.slug.slice(0, 95).replace(/-$/, "")}-copy-${crypto.randomUUID().slice(0, 8)}`,
        status: "DRAFT", authorId: actor.id, byline: original.byline, featuredImageUrl: original.featuredImageUrl,
        excerpt: original.excerpt, content: original.content, tags: { connect: original.tags },
        ...(app && { app: { create: {
          name: app.name, type: app.type, developer: app.developer, publisher: app.publisher, categoryId: app.categoryId,
          androidRequirements: app.androidRequirements, minAndroidApi: app.minAndroidApi, iconUrl: app.iconUrl,
          screenshots: app.screenshots, features: app.features, installation: app.installation, changelog: app.changelog,
          faqs: app.faqs ?? Prisma.JsonNull, officialUrl: app.officialUrl, sourceUrl: app.sourceUrl, license: app.license,
        } } }),
      } });
      await audit(actor, "post.duplicate", "Post", replica.id, { originalId: original.id }, tx);
      return replica.id;
    });
  } catch (error) {
    return actionMessage(error);
  }
  redirect(`/admin/posts/${copyId}`);
}

export async function restoreRevision(id: string, revisionId: string) {
  try {
    const actor = await requirePermission("catalog:publish");
    await db.$transaction(async (tx) => {
      const [post, revision] = await Promise.all([
        tx.post.findUnique({ where: { id }, include: editInclude }),
        tx.postRevision.findFirst({ where: { id: revisionId, postId: id } }),
      ]);
      if (!post || !revision) throw new StudioError("This revision no longer exists.");
      const source = z.object({
        title: z.string(), excerpt: z.string(), slug: z.string(), content: z.string(), byline: z.string().optional(),
        featuredImageUrl: z.string(),
      }).parse(revision.snapshot);
      await tx.postRevision.create({ data: { postId: id, authorId: actor.id, snapshot: revisionSnapshot(post) } });
      await tx.post.update({ where: { id }, data: { ...source, content: sanitizeContent(source.content), status: "DRAFT", publishedAt: null } });
      await audit(actor, "post.revision.restore", "Post", id, { revisionId }, tx);
    });
  } catch (error) {
    return actionMessage(error);
  }
  invalidate();
  return "Saved editorial fields from the revision as a draft.";
}
