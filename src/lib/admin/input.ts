import { z } from "zod";
import { faqSchema, localPathSchema, mediaUrlSchema, safeWebUrl, slugSchema } from "@/lib/content";
import { StudioError } from "@/lib/admin/errors";

export const text = (max: number) => z.string().trim().max(max);
export const required = (max: number) => text(max).min(1, "This field is required.");
export const freshId = z.string().trim().min(8).max(100);
export const publication = z.enum(["DRAFT", "PUBLISHED", "SCHEDULED", "TRASHED"]);
export const appType = z.enum(["APP", "GAME"]);
export const int = (min: number, max: number) => z.coerce.number().int().min(min).max(max);
export const url = z.union([mediaUrlSchema, z.literal("")]);
export const web = z.union([safeWebUrl, z.literal("")]);
export const path = localPathSchema.refine((value) => !/[?#%]/.test(value) && !value.includes("//") && !value.split("/").some((segment) => segment === "." || segment === ".."), "Use a canonical path without query parameters.");
export const navUrl = z.union([localPathSchema, safeWebUrl]);
export const lines = (value: string) => value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
export const field = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
};
export const checked = (form: FormData, name: string) => form.get(name) === "on";

export function date(value: string) {
  if (!value) return null;
  const input = /(?:Z|[+-]\d{2}:\d{2})$/i.test(value) ? value : `${value}Z`;
  const parsed = new Date(input);
  if (!Number.isFinite(parsed.getTime())) throw new StudioError("Enter a valid UTC date and time.");
  return parsed;
}

export function publishDate(status: z.infer<typeof publication>, requested: string, existing?: Date | null) {
  if (status === "DRAFT" || status === "TRASHED") return null;
  if (status === "PUBLISHED") return existing && existing <= new Date() ? existing : new Date();
  const scheduled = date(requested);
  if (!scheduled || scheduled <= new Date()) throw new StudioError("Choose a future UTC time for scheduled content.");
  return scheduled;
}

export function objectJson(value: string) {
  let parsed: unknown;
  try { parsed = JSON.parse(value || "{}"); } catch { throw new StudioError("Enter valid JSON."); }
  return z.record(z.string(), z.json()).parse(parsed);
}

export function faqInput(value: string) {
  return faqSchema.parse(lines(value).map((row) => {
    const [question, ...answer] = row.split("|");
    return { question, answer: answer.join("|") };
  }));
}

export const seoSchema = z.object({
  title: text(160), description: text(400), focusKeyword: text(140),
  secondaryKeywords: z.array(text(100)).max(25), canonicalUrl: web,
  robots: z.enum(["index,follow", "noindex,follow", "noindex,nofollow", "index,nofollow"]),
  ogTitle: text(160), ogDescription: text(400), ogImageUrl: url,
  breadcrumbTitle: text(120), searchIntentChecked: z.boolean(),
});

export function seoInput(form: FormData) {
  return {
    ...seoSchema.parse({
      title: field(form, "seoTitle"), description: field(form, "seoDescription"),
      focusKeyword: field(form, "focusKeyword"), secondaryKeywords: lines(field(form, "secondaryKeywords")),
      canonicalUrl: field(form, "canonicalUrl"), robots: field(form, "robots") || "index,follow",
      ogTitle: field(form, "ogTitle"), ogDescription: field(form, "ogDescription"), ogImageUrl: field(form, "ogImageUrl"),
      breadcrumbTitle: field(form, "breadcrumbTitle"), searchIntentChecked: checked(form, "searchIntentChecked"),
    }),
    structuredData: objectJson(field(form, "structuredData")),
  };
}

export const postInput = z.object({
  title: required(160), slug: slugSchema, excerpt: text(500), content: text(200000),
  status: publication, featuredImageUrl: url,
});
