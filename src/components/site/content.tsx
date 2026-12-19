import { ChevronRight } from "lucide-react";
import { headers } from "next/headers";
import Link from "next/link";
import type { ReactNode } from "react";
import { sanitizeContent } from "@/lib/content";
import { breadcrumbSchema, jsonLd } from "@/lib/seo";

export type Crumb = { title: string; path: string };

export async function Schema({ data }: { data: unknown }) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return <script nonce={nonce} type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(data) }} />;
}

export function Breadcrumbs({ crumbs }: { crumbs: Crumb[] }) {
  const trail = [{ title: "Home", path: "/" }, ...crumbs];
  return <>
    <nav className="breadcrumbs" aria-label="Breadcrumb">
      <ol>{trail.map((crumb, index) => <li key={crumb.path}>
        {index > 0 && <ChevronRight size={13} aria-hidden="true" />}
        {index === trail.length - 1 ? <span aria-current="page">{crumb.title}</span> : <Link href={crumb.path}>{crumb.title}</Link>}
      </li>)}</ol>
    </nav>
    <Schema data={breadcrumbSchema(trail)} />
  </>;
}

export function PageIntro({ title, description, children }: { title: string; description?: string | null; children?: ReactNode }) {
  return <header className="page-intro"><h1>{title}</h1>{description && <p>{description}</p>}{children}</header>;
}

function headingText(html: string) {
  return html.replace(/<[^>]+>/g, "")
    .replace(/&(amp|lt|gt|quot|apos|nbsp|#39|#x27);/g, (_, entity: string) => ({ amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'", nbsp: " ", "#39": "'", "#x27": "'" })[entity] ?? "")
    .trim();
}

export function RichText({ html }: { html: string }) {
  const safeHtml = sanitizeContent(html);
  const headings: Array<{ id: string; label: string; child: boolean }> = [];
  const content = safeHtml.replace(/<(h[23])\b([^>]*)>([\s\S]*?)<\/\1>/g, (match, tag: string, attrs: string, body: string) => {
    const label = headingText(body);
    if (!label) return match;
    const existing = attrs.match(/\bid="([A-Za-z0-9_-]+)"/)?.[1];
    const id = existing ?? `article-heading-${headings.length + 1}`;
    headings.push({ id, label, child: tag === "h3" });
    return existing ? match : `<${tag}${attrs} id="${id}">${body}</${tag}>`;
  });
  return <>
    {headings.length >= 4 && <nav className="article-toc" aria-label="On this page">
      <strong>On this page</strong>
      <ol>{headings.map((heading) => <li key={heading.id} className={heading.child ? "toc-child" : undefined}>
        <a href={`#${heading.id}`}>{heading.label}</a>
      </li>)}</ol>
    </nav>}
    <div className="rich-content" dangerouslySetInnerHTML={{ __html: content }} />
  </>;
}

export function FaqList({ faqs }: { faqs: Array<{ question: string; answer: string }> }) {
  if (!faqs.length) return null;
  return <section className="detail-panel" aria-labelledby="faq-heading">
    <h2 id="faq-heading">Frequently asked questions</h2>
    <div className="faq-list">{faqs.map((faq, index) => <details key={`${faq.question}-${index}`}>
      <summary>{faq.question}</summary>
      <p>{faq.answer}</p>
    </details>)}</div>
    <Schema data={{
      "@context": "https://schema.org", "@type": "FAQPage",
      mainEntity: faqs.map(({ question, answer }) => ({
        "@type": "Question", name: question, acceptedAnswer: { "@type": "Answer", text: answer },
      })),
    }} />
  </section>;
}
