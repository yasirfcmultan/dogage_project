import Link from "next/link";
import { forbidden, notFound, redirect } from "next/navigation";
import { PostEditor } from "@/components/admin/post-editor";
import { StudioForm } from "@/components/admin/form";
import { seoChecks } from "@/components/admin/record-editors";
import { getActor, hasPermission } from "@/lib/access";
import { duplicatePost, restoreRevision } from "@/lib/admin/posts";
import { db } from "@/lib/db";

export default async function EditPost({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ kind?: string }>;
}) {
  const [{ id }, query, actor] = await Promise.all([params, searchParams, getActor()]);
  if (!actor) redirect("/admin/login");
  if (!hasPermission(actor, "catalog:edit")) forbidden();
  const [post, categories, tags, related, revisions] = await Promise.all([
    id === "new" ? null : db.post.findUnique({ where: { id }, include: { app: { include: { relatedApps: { select: { id: true } } } }, tags: { select: { id: true } }, seo: true } }),
    db.category.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, type: true } }),
    db.tag.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.app.findMany({ where: { postId: { not: id }, post: { status: "PUBLISHED" } }, orderBy: { name: "asc" }, select: { id: true, name: true }, take: 300 }),
    id === "new" ? [] : db.postRevision.findMany({ where: { postId: id }, orderBy: { createdAt: "desc" }, take: 20, include: { author: { select: { name: true } } } }),
  ]);
  const publisher = hasPermission(actor, "catalog:publish");
  const editsSeo = hasPermission(actor, "seo:manage");
  if (id !== "new" && !post) notFound();
  if (!publisher && post && (post.authorId !== actor.id || post.status !== "DRAFT")) forbidden();
  const kind = post ? post.app?.type ?? "BLOG" : query.kind === "GAME" || query.kind === "BLOG" ? query.kind : "APP";
  const publicHref = post ? `/${kind === "APP" ? "apps" : kind === "GAME" ? "games" : "blog"}/${post.slug}` : undefined;
  const [duplicateTitle, duplicateDescription] = post?.seo ? await Promise.all([
    post.seo.title ? db.seoMetadata.count({ where: { id: { not: post.seo.id }, title: { equals: post.seo.title, mode: "insensitive" } } }) : 0,
    post.seo.description ? db.seoMetadata.count({ where: { id: { not: post.seo.id }, description: { equals: post.seo.description, mode: "insensitive" } } }) : 0,
  ]) : [0, 0];
  const checks = editsSeo ? seoChecks((await db.siteSetting.findUnique({ where: { key: "seo" } }))?.value) : undefined;
  return <>
    <header className="studio-title"><h1>{post?.title ?? "Add new post"}</h1>
      {post && <p>
        <Link href={`${publicHref}?preview=${post.previewToken}`} target="_blank" rel="noreferrer">Preview post</Link>
        {post.app && publisher && <> · <Link href={`/admin/versions?app=${post.app.id}`}>Manage versions</Link></>}
      </p>}
    </header>
    <PostEditor post={post ?? undefined} initialKind={kind} categories={categories} tags={tags} related={related} publisher={publisher}
      authorizes={hasPermission(actor, "downloads:manage")} editsSeo={editsSeo}
      duplicateTitle={duplicateTitle > 0} duplicateDescription={duplicateDescription > 0} checks={checks} />
    {post && publisher && <StudioForm action={duplicatePost.bind(null, post.id)} label="Duplicate as draft"><h2>Duplicate post</h2><p>Create an editable draft from this post.</p></StudioForm>}
    {post && publisher && revisions.length > 0 && <section><h2>Revision history</h2>
      {revisions.map((revision) => <StudioForm key={revision.id} action={restoreRevision.bind(null, post.id, revision.id)} label="Restore editorial fields as draft">
        <p><time dateTime={revision.createdAt.toISOString()}>{revision.createdAt.toUTCString()}</time> · {revision.author?.name ?? "Former staff member"}</p>
      </StudioForm>)}
    </section>}
  </>;
}
