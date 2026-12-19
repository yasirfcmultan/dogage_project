"use client";

import type { App, Post, SeoMetadata } from "@prisma/client";
import { useState } from "react";
import { RichEditor } from "@/components/admin/editor";
import { Area, Check, Field, SelectField, options, statuses, utcValue } from "@/components/admin/fields";
import { StudioForm } from "@/components/admin/form";
import { SeoFields } from "@/components/admin/seo-fields";
import { savePost } from "@/lib/admin/posts";
import type { SeoAnalysisInput } from "@/lib/seo-analysis";

type Choice = { id: string; name: string };
type Props = {
  post?: Post & { app: (App & { relatedApps: { id: string }[] }) | null; seo: SeoMetadata | null; tags: { id: string }[] };
  initialKind: "APP" | "GAME" | "BLOG";
  categories: (Choice & { type: string })[];
  related: Choice[];
  tags: Choice[];
  publisher: boolean;
  authorizes: boolean;
  editsSeo: boolean;
  duplicateTitle?: boolean;
  duplicateDescription?: boolean;
  checks?: SeoAnalysisInput["checks"];
};

function faqText(faqs: unknown) {
  if (!Array.isArray(faqs)) return "";
  return faqs.map((faq) => `${faq.question} | ${faq.answer}`).join("\n");
}

export function PostEditor({ post, initialKind, categories, related, tags, publisher, authorizes, editsSeo, duplicateTitle, duplicateDescription, checks }: Props) {
  const [kind, setKind] = useState<"APP" | "GAME" | "BLOG">(initialKind);
  const app = post?.app;
  return <StudioForm action={savePost.bind(null, post?.id ?? "")} label={post ? "Save post" : "Create post"}>
    <div className="studio-grid">
      <Field label="Post title" name="title" defaultValue={post?.title} required maxLength={160} />
      <Field label="Slug" name="slug" defaultValue={post?.slug} required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={120} />
      {post ? <>
        <input type="hidden" name="kind" value={kind} />
        <p>The post type is {kind.toLowerCase()}.</p>
      </> : <SelectField label="Post type" name="kind" value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
        {options([["APP", "Android app"], ["GAME", "Android game"], ["BLOG", "Blog article"]])}
      </SelectField>}
      <Field label="Author byline" name="byline" defaultValue={post?.byline} maxLength={160} />
      <Field label="Featured image URL" name="featuredImageUrl" defaultValue={post?.featuredImageUrl} />
      {publisher && <SelectField label="Publication status" name="status" defaultValue={post?.status ?? "DRAFT"}>{options(statuses)}</SelectField>}
      {publisher && <Field label="Scheduled publication in UTC" name="scheduledAt" type="datetime-local" defaultValue={utcValue(post?.publishedAt)} />}
    </div>
    <Area label="Short description" name="excerpt" defaultValue={post?.excerpt} maxLength={500} />
    <h2>Content</h2>
    <RichEditor initial={post?.content} />
    {kind !== "BLOG" && <details open>
      <summary>App specifications and distribution</summary>
      <div className="studio-grid">
        <Field label="Application name" name="name" defaultValue={app?.name} required maxLength={160} />
        <Field label="Android package name" name="packageName" defaultValue={app?.packageName ?? ""} maxLength={200} />
        <Field label="Developer" name="developer" defaultValue={app?.developer} maxLength={160} />
        <Field label="Publisher" name="publisher" defaultValue={app?.publisher} maxLength={160} />
        <SelectField key={kind} label="Category" name="categoryId" defaultValue={app?.categoryId ?? ""}>
          <option value="">Choose a category</option>{options(categories.filter((row) => row.type === kind).map(({ id, name }) => [id, name] as const))}
        </SelectField>
        <Field label="Android requirements" name="androidRequirements" defaultValue={app?.androidRequirements} maxLength={100} />
        <Field label="Minimum Android API" name="minAndroidApi" type="number" min={1} max={100} defaultValue={app?.minAndroidApi ?? ""} />
        <Field label="Release date in UTC" name="releaseDate" type="date" defaultValue={app?.releaseDate?.toISOString().slice(0, 10)} />
        <Field label="Latest update date in UTC" name="releaseUpdatedAt" type="date" defaultValue={app?.releaseUpdatedAt?.toISOString().slice(0, 10)} />
        <Field label="App icon URL" name="iconUrl" defaultValue={app?.iconUrl} />
        <Field label="Official developer or store URL" name="officialUrl" type="url" defaultValue={app?.officialUrl} />
        <Field label="Verified source URL" name="sourceUrl" type="url" defaultValue={app?.sourceUrl} />
        <Field label="License" name="license" defaultValue={app?.license} maxLength={200} />
      </div>
      <Area label="Screenshot URLs, one per line" name="screenshots" defaultValue={app?.screenshots.join("\n")} />
      <Area label="Features, one per line" name="features" defaultValue={app?.features.join("\n")} />
      <Area label="Installation instructions" name="installation" defaultValue={app?.installation} />
      <Area label="Changelog" name="changelog" defaultValue={app?.changelog} />
      <Area label="FAQs, one question | answer pair per line" name="faqs" defaultValue={faqText(app?.faqs)} />
      {authorizes && <>
        <Area label="Distribution authorization evidence" name="authorizationNote" defaultValue={app?.authorizationNote} maxLength={4000} />
        <Check label="I verified permission to distribute APKs for this app" name="distributionVerified" defaultChecked={Boolean(app?.distributionVerifiedAt)} />
      </>}
      <div className="studio-grid">
        <Check label="Featured" name="featured" defaultChecked={app?.featured} />
        <Check label="Editor’s choice" name="editorsChoice" defaultChecked={app?.editorsChoice} />
        <Check label="Recommended" name="recommended" defaultChecked={app?.recommended} />
        <Check label="Upcoming release" name="upcoming" defaultChecked={app?.upcoming} />
      </div>
      {related.length > 0 && <SelectField label="Related apps and games" name="relatedApps" multiple defaultValue={app?.relatedApps.map((row) => row.id)}>
        {options(related.map(({ id, name }) => [id, name] as const))}
      </SelectField>}
    </details>}
    {tags.length > 0 && <SelectField label="Tags" name="tags" multiple defaultValue={post?.tags.map((tag) => tag.id)}>
      {options(tags.map(({ id, name }) => [id, name] as const))}
    </SelectField>}
    {editsSeo && <SeoFields record={post?.seo} fallbackSlug={post?.slug} fallbackContent={post?.content} duplicateTitle={duplicateTitle} duplicateDescription={duplicateDescription} checks={checks} />}
  </StudioForm>;
}
