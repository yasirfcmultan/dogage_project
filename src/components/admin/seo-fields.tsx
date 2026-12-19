"use client";

import type { SeoMetadata } from "@prisma/client";
import { useEffect, useState } from "react";
import { Area, Check, Field, SelectField, options } from "@/components/admin/fields";
import { analyzeSeo, type SeoAnalysisInput } from "@/lib/seo-analysis";

export function SeoFields({ record, fallbackContent = "", fallbackSlug = "", duplicateTitle, duplicateDescription, checks }: {
  record?: SeoMetadata | null; fallbackContent?: string; fallbackSlug?: string; duplicateTitle?: boolean; duplicateDescription?: boolean; checks?: SeoAnalysisInput["checks"];
}) {
  const [formInfo, setFormInfo] = useState({ slug: fallbackSlug, content: fallbackContent });
  const [values, setValues] = useState({ title: record?.title ?? "", description: record?.description ?? "", focusKeyword: record?.focusKeyword ?? "", searchIntentChecked: record?.searchIntentChecked ?? false });
  const [duplicates, setDuplicates] = useState({ title: values.title, description: values.description, duplicateTitle, duplicateDescription });
  useEffect(() => {
    let control: AbortController | undefined;
    const listener = (event: Event) => {
      const form = (event.target as HTMLElement | null)?.closest("form");
      if (!form || !(form.elements.namedItem("seoTitle"))) return;
      const data = new FormData(form);
      const content = form.querySelector(".tiptap")?.innerHTML || String(data.get("content") ?? fallbackContent);
      setFormInfo({ slug: String(data.get("slug") ?? fallbackSlug), content });
    };
    document.addEventListener("input", listener);
    const timer = window.setTimeout(() => {
      if (!values.title && !values.description) return;
      control = new AbortController();
      void fetch("/api/admin/seo-check", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: record?.id, title: values.title, description: values.description }),
        signal: control.signal,
      }).then(async (response) => {
        if (response.ok) setDuplicates({ title: values.title, description: values.description, ...(await response.json()) });
      }).catch(() => undefined);
    }, 450);
    return () => {
      document.removeEventListener("input", listener);
      window.clearTimeout(timer);
      control?.abort();
    };
  }, [fallbackContent, fallbackSlug, values.title, values.description, record?.id]);
  const result = analyzeSeo({
    ...values, ...formInfo, checks,
    duplicateTitle: values.title === duplicates.title && duplicates.duplicateTitle,
    duplicateDescription: values.description === duplicates.description && duplicates.duplicateDescription,
  });
  return <details>
    <summary>Search appearance and SEO analysis</summary>
    <div className="studio-grid">
      <Field label="SEO title" name="seoTitle" value={values.title} maxLength={160} onChange={(e) => setValues({ ...values, title: e.target.value })} />
      <Field label="Focus keyword" name="focusKeyword" value={values.focusKeyword} maxLength={140} onChange={(e) => setValues({ ...values, focusKeyword: e.target.value })} />
      <Field label="Canonical URL" name="canonicalUrl" type="url" defaultValue={record?.canonicalUrl} />
      <SelectField label="Indexing rules" name="robots" defaultValue={record?.robots ?? "index,follow"}>{options(["index,follow", "noindex,follow", "noindex,nofollow", "index,nofollow"])}</SelectField>
      <Field label="Social sharing title" name="ogTitle" defaultValue={record?.ogTitle} maxLength={160} />
      <Field label="Social sharing image URL" name="ogImageUrl" defaultValue={record?.ogImageUrl} />
      <Field label="Breadcrumb title" name="breadcrumbTitle" defaultValue={record?.breadcrumbTitle} maxLength={120} />
    </div>
    <Area label="Meta description" name="seoDescription" value={values.description} maxLength={400} onChange={(e) => setValues({ ...values, description: e.target.value })} />
    <Area label="Social sharing description" name="ogDescription" defaultValue={record?.ogDescription} maxLength={400} />
    <Area label="Secondary keywords, one per line" name="secondaryKeywords" defaultValue={record?.secondaryKeywords.join("\n")} />
    <Area label="Structured data properties (JSON)" name="structuredData" defaultValue={record ? JSON.stringify(record.structuredData, null, 2) : "{}"} />
    <Check label="I reviewed the audience’s search intent" name="searchIntentChecked" checked={values.searchIntentChecked} onChange={(e) => setValues({ ...values, searchIntentChecked: e.target.checked })} />
    <output aria-live="polite"><strong>{result.score}/100</strong> editorial SEO score</output>
    <ul>{result.checks.filter((check) => !check.passed).map((check) => <li key={check.id}>{check.recommendation}</li>)}</ul>
  </details>;
}
