const weights = {
  title: 12,
  description: 12,
  keyword: 13,
  intent: 7,
  headings: 9,
  readability: 8,
  alt: 6,
  internal: 6,
  external: 5,
  duplicate: 8,
  metadata: 8,
  slug: 6,
} as const;

type CheckId = keyof typeof weights;

export type SeoAnalysisInput = {
  title?: string | null;
  description?: string | null;
  focusKeyword?: string | null;
  secondaryKeywords?: string[] | null;
  slug?: string | null;
  content?: string | null;
  searchIntentChecked?: boolean;
  duplicateTitle?: boolean;
  duplicateDescription?: boolean;
  checks?: Partial<Record<CheckId, boolean>>;
};

function readableText(html: string) {
  return html.replace(/<[^>]+>/g, " ").replace(/&[a-z0-9#]+;/gi, " ").replace(/\s+/g, " ").trim();
}

export function analyzeSeo(input: SeoAnalysisInput) {
  const title = input.title?.trim() ?? "";
  const description = input.description?.trim() ?? "";
  const keyword = input.focusKeyword?.trim().toLowerCase() ?? "";
  const slug = input.slug?.trim() ?? "";
  const content = input.content ?? "";
  const body = readableText(content);
  const words = body.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu)?.length ?? 0;
  const sentences = body.match(/[.!?]+(?=\s|$)/g)?.length ?? 0;
  const headings = [...content.matchAll(/<h([1-6])\b[^>]*>/gi)].map((match) => Number(match[1]));
  const images = [...content.matchAll(/<img\b[^>]*>/gi)].map((match) => match[0]);
  const links = [...content.matchAll(/<a\b[^>]*\shref\s*=\s*["']([^"']+)["']/gi)].map((match) => match[1]);
  const focusInTitle = Boolean(keyword && title.toLowerCase().includes(keyword));
  const focusInOpening = Boolean(keyword && body.slice(0, 450).toLowerCase().includes(keyword));
  const passedHeadings = headings.length > 0 && headings[0] === 2 && headings.every(
    (level, index) => index === 0 || (level >= 2 && level - headings[index - 1] <= 1),
  );
  const checks = [
    { id: "title", label: "Title length", passed: title.length >= 25 && title.length <= 65, recommendation: "Write a distinct title of about 25 to 65 characters." },
    { id: "description", label: "Description length", passed: description.length >= 70 && description.length <= 165, recommendation: "Summarize the page in about 70 to 165 characters." },
    { id: "keyword", label: "Focus keyword placement", passed: focusInTitle && focusInOpening, recommendation: "Use the focus phrase naturally in the title and opening section." },
    { id: "intent", label: "Search intent review", passed: Boolean(input.searchIntentChecked), recommendation: "Confirm that the opening answers the query and supports the next likely task." },
    { id: "headings", label: "Heading structure", passed: passedHeadings, recommendation: "Start content sections with level two headings and nest related headings in order." },
    { id: "readability", label: "Sentence readability", passed: words >= 35 && words / Math.max(sentences, 1) <= 25, recommendation: "Break up long sentences and add context where the page needs it." },
    { id: "alt", label: "Image alternatives", passed: images.every((tag) => /\salt\s*=\s*["'][^"']*["']/i.test(tag)), recommendation: "Add an ALT attribute to each image. Use an empty ALT value for decorative images." },
    { id: "internal", label: "Internal linking", passed: links.some((link) => /^\/(?!\/)/.test(link)), recommendation: "Link to a relevant guide, category, or listing on the site." },
    { id: "external", label: "External reference", passed: links.some((link) => /^https:\/\//i.test(link)), recommendation: "Cite an official source when readers need to verify a claim." },
    { id: "duplicate", label: "Distinct metadata", passed: Boolean(title && description) && !input.duplicateTitle && !input.duplicateDescription, recommendation: "Check other pages for the same title or description, then distinguish this page." },
    { id: "metadata", label: "Metadata present", passed: Boolean(title && description), recommendation: "Set an SEO title and meta description." },
    { id: "slug", label: "Readable slug", passed: /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length <= 80, recommendation: "Use a short, lowercase slug with words separated by hyphens." },
  ] satisfies { id: CheckId; label: string; passed: boolean; recommendation: string }[];
  const enabled = checks.filter((check) => input.checks?.[check.id] !== false).map((check) => ({
    ...check,
    weight: weights[check.id],
  }));
  const total = enabled.reduce((sum, check) => sum + check.weight, 0);
  const earned = enabled.reduce((sum, check) => sum + (check.passed ? check.weight : 0), 0);
  return { score: total ? Math.round(100 * earned / total) : 0, checks: enabled };
}
