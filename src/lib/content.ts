import type { ContentStatus } from "@prisma/client";
import sanitizeHtml from "sanitize-html";
import { z } from "zod";

export const slugSchema = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters and numbers separated by hyphens.");

export const safeWebUrl = z.string().trim().max(2_000).url().refine((value) => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}, "Use a valid HTTPS URL.");

export const faqSchema = z.array(z.object({
  question: z.string().trim().min(1).max(250),
  answer: z.string().trim().min(1).max(2_000),
})).max(25);

export const localPathSchema = z.string().trim().max(2_000).regex(/^\/(?![\/\\])[^\\\u0000-\u0020]*$/, "Use a local path.");
export const mediaUrlSchema = z.union([localPathSchema, safeWebUrl]);

export function sanitizeContent(html: string) {
  return sanitizeHtml(html, {
    allowedTags: [
      "p", "br", "hr", "h2", "h3", "h4", "h5", "h6", "strong", "em", "b", "i", "s", "u", "ul", "ol",
      "li", "blockquote", "a", "img", "figure", "figcaption", "table", "caption", "thead", "tbody",
      "tfoot", "tr", "th", "td", "pre", "code", "iframe", "aside", "details", "summary", "div", "span", "nav",
    ],
    allowedAttributes: {
      "*": ["id", "aria-label"],
      a: ["href", "title", "target", "rel"],
      img: ["src", "alt", "width", "height", "loading", "decoding", "title"],
      ol: ["start"],
      td: ["colspan", "rowspan"],
      th: ["colspan", "rowspan", "scope"],
      iframe: ["src", "title", "width", "height", "loading", "allowfullscreen", "referrerpolicy", "sandbox"],
      aside: ["class", "data-type"],
      details: ["class", "data-type", "open"],
      div: ["class", "data-type", "data-youtube-video"],
      nav: ["class", "data-type"],
    },
    allowedClasses: {
      aside: ["callout"],
      details: ["faq-block"],
      div: ["callout", "faq-block", "table-of-contents"],
      nav: ["table-of-contents"],
    },
    allowedSchemes: ["https", "mailto"],
    allowedSchemesByTag: { img: ["https"], iframe: ["https"] },
    allowedIframeHostnames: ["www.youtube-nocookie.com", "player.vimeo.com"],
    allowIframeRelativeUrls: false,
    allowProtocolRelative: false,
    transformTags: {
      a(tagName, attributes) {
        return { tagName, attribs: { ...attributes, rel: "noopener noreferrer" } };
      },
      img(tagName, attributes) {
        return { tagName, attribs: { ...attributes, loading: "lazy", decoding: "async" } };
      },
      iframe(tagName, attributes) {
        const parsed = safeWebUrl.safeParse(attributes.src);
        if (!parsed.success) return { tagName: "span", attribs: {} };
        const url = new URL(parsed.data);
        const allowed = (url.hostname === "www.youtube-nocookie.com" && /^\/embed\/[\w-]+$/.test(url.pathname))
          || (url.hostname === "player.vimeo.com" && /^\/video\/\d+$/.test(url.pathname));
        if (!allowed || url.port) return { tagName: "span", attribs: {} };
        return {
          tagName,
          attribs: {
            ...attributes,
            title: attributes.title || "Embedded video",
            loading: "lazy",
            referrerpolicy: "strict-origin-when-cross-origin",
            sandbox: "allow-scripts allow-same-origin allow-presentation",
          },
        };
      },
    },
  });
}

export function summarizeHtml(html: string, maxLength = 160) {
  const stripped = sanitizeHtml(html.replace(/<\/(?:p|h[1-6]|li|div)>/gi, "$& "), {
    allowedTags: [],
    allowedAttributes: {},
  })
    .replace(/&(?:amp|quot|apos|lt|gt|nbsp|#39);/g, (entity) => ({
      "&amp;": "&", "&quot;": '"', "&apos;": "'", "&#39;": "'", "&lt;": "<", "&gt;": ">", "&nbsp;": " ",
    })[entity] ?? entity)
    .replace(/\s+/g, " ")
    .trim();
  if (stripped.length <= maxLength) return stripped;
  return `${stripped.slice(0, maxLength - 1).trimEnd()}…`;
}

export function effectivePublished(
  entry: { status: ContentStatus; publishedAt: Date | null },
  now = new Date(),
) {
  return entry.status === "PUBLISHED" || (entry.status === "SCHEDULED" && entry.publishedAt !== null && entry.publishedAt <= now);
}

export function publishedFilter(now = new Date()) {
  return {
    OR: [{ status: "PUBLISHED" as const }, { status: "SCHEDULED" as const, publishedAt: { lte: now } }],
  };
}
