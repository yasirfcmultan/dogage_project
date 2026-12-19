import { BookOpen, MessagesSquare } from "lucide-react";
import Link from "next/link";
import type { Comment, Page, Post, Service } from "@prisma/client";
import { absoluteUrl } from "@/lib/seo";
import { formatDate, publicImage, readFaqs } from "@/lib/site";
import { Breadcrumbs, FaqList, PageIntro, RichText, Schema } from "./content";
import { PublicForm, type FormKind } from "./public-form";
import { EmptyState, SiteImage } from "./visuals";

type ArticleCardData = Pick<Post, "slug" | "title" | "excerpt" | "publishedAt" | "featuredImageUrl">;

export function ArticleCard({ article }: { article: ArticleCardData }) {
  const image = publicImage(article.featuredImageUrl);
  return <Link href={`/blog/${article.slug}`} className="editorial-card">
    {image && <SiteImage src={image} alt="" width={480} height={220} loading="lazy" />}
    <span className="editorial-copy">
      {article.publishedAt && <time dateTime={article.publishedAt.toISOString()}>{formatDate(article.publishedAt)}</time>}
      <strong>{article.title}</strong>{article.excerpt && <span>{article.excerpt}</span>}
    </span>
  </Link>;
}

export function BlogView({ page, posts, pageNumber, hasNext }: {
  page: Page | null; posts: ArticleCardData[]; pageNumber: number; hasNext: boolean;
}) {
  const title = page?.title || "Droidfield blog";
  return <div className="container page-content">
    <Breadcrumbs crumbs={[{ title: "Blog", path: "/blog" }]} />
    <PageIntro title={title} description={page?.excerpt || "Practical guides to finding, evaluating and using Android software."} />
    {page?.content && <div className="editorial-intro"><RichText html={page.content} /></div>}
    {posts.length ? <div className="editorial-grid blog-grid">{posts.map((article) => <ArticleCard key={article.slug} article={article} />)}</div> :
      <EmptyState title="No articles on this page" link={pageNumber > 1 ? { href: "/blog", title: "Back to the blog" } : undefined} />}
    {(pageNumber > 1 || hasNext) && <nav className="pagination" aria-label="Blog pages">
      {pageNumber > 1 && <Link href={pageNumber === 2 ? "/blog" : `/blog?page=${pageNumber - 1}`}>Previous</Link>}
      {hasNext && <Link href={`/blog?page=${pageNumber + 1}`}>Next</Link>}
    </nav>}
    <Schema data={{ "@context": "https://schema.org", "@type": "CollectionPage", name: title, url: absoluteUrl("/blog") }} />
  </div>;
}

export function ArticleView({ post, preview }: {
  post: Post & { author: { name: string } | null; comments: Comment[] }; preview: boolean;
}) {
  const path = `/blog/${post.slug}`;
  const author = post.byline || post.author?.name;
  const image = publicImage(post.featuredImageUrl);
  return <div className="container page-content narrow">
    <Breadcrumbs crumbs={[{ title: "Blog", path: "/blog" }, { title: post.title, path }]} />
    {preview && <p className="preview-notice" role="status">Editorial preview · Scheduled or unpublished content</p>}
    <article>
      <PageIntro title={post.title} description={post.excerpt}>
        <div className="article-byline">{author && <span>{author}</span>}
          {post.publishedAt && <time dateTime={post.publishedAt.toISOString()}>Published {formatDate(post.publishedAt)}</time>}
          <time dateTime={post.updatedAt.toISOString()}>Updated {formatDate(post.updatedAt)}</time>
        </div>
      </PageIntro>
      {image && <SiteImage className="article-image" src={image} alt="" width={960} height={480} priority />}
      <RichText html={post.content} />
    </article>
    {!preview && <>
      <Schema data={{
        "@context": "https://schema.org", "@type": "Article", headline: post.title, description: post.excerpt || undefined,
        url: absoluteUrl(path), datePublished: post.publishedAt?.toISOString(), dateModified: post.updatedAt.toISOString(),
        author: author ? { "@type": post.byline ? "Organization" : "Person", name: author } : undefined,
        image: image ? absoluteUrl(image) : undefined,
      }} />
      <section className="detail-panel article-comments" aria-labelledby="comments-heading">
        <h2 id="comments-heading"><MessagesSquare size={21} /> Discussion</h2>
        {post.comments.length > 0 && <ul className="responses">{post.comments.map((comment) => <li key={comment.id}>
          <strong>{comment.name}</strong>
          <time className="response-meta" dateTime={comment.createdAt.toISOString()}>{formatDate(comment.createdAt)}</time>
          <p>{comment.body}</p>
        </li>)}</ul>}
        <details className="review-form"><summary>Leave a comment</summary><PublicForm kind="comment" defaults={{ postId: post.id }} /></details>
      </section>
    </>}
  </div>;
}

export function ServicesView({ services, page }: { services: Service[]; page: Page | null }) {
  const title = page?.title || "Services";
  return <div className="container page-content">
    <Breadcrumbs crumbs={[{ title, path: "/services" }]} />
    <PageIntro title={title} description={page?.excerpt || "Find resources for app discovery and ways to get in touch with the editorial team."} />
    {page?.content && <div className="editorial-intro"><RichText html={page.content} /></div>}
    {services.length ? <div className="editorial-grid">{services.map((service) => <Link href={`/services/${service.slug}`} key={service.id} className="editorial-card">
      <span className="editorial-copy"><BookOpen size={24} /><strong>{service.title}</strong><span>{service.excerpt}</span></span>
    </Link>)}</div> : <EmptyState title="Service information is being prepared" link={{ href: "/contact-us", title: "Contact the team" }} />}
    <Schema data={{ "@context": "https://schema.org", "@type": "CollectionPage", name: title, url: absoluteUrl("/services") }} />
  </div>;
}

export function ServiceView({ service, brand }: { service: Service; brand: string }) {
  const path = `/services/${service.slug}`;
  return <div className="container page-content narrow">
    <Breadcrumbs crumbs={[{ title: "Services", path: "/services" }, { title: service.title, path }]} />
    <PageIntro title={service.title} description={service.excerpt}>
      <div className="detail-actions"><a className="button primary" href="#service-inquiry">Contact the team</a><Link className="button secondary" href="/categories">Browse categories</Link></div>
    </PageIntro>
    <RichText html={service.content} />
    <FaqList faqs={readFaqs(service.faqs)} />
    <section className="detail-panel" id="service-inquiry" aria-labelledby="service-inquiry-heading">
      <h2 id="service-inquiry-heading">Ask about this service</h2>
      <PublicForm kind="contact" defaults={{ subject: service.title, sourcePath: path }} />
    </section>
    <Schema data={{
      "@context": "https://schema.org", "@type": "Service", name: service.title, description: service.excerpt || undefined,
      provider: { "@type": "Organization", name: brand }, url: absoluteUrl(path),
    }} />
  </div>;
}

const formPages: Record<string, FormKind> = { "contact-us": "contact", "request-app": "request", "report-issue": "report" };

export function ContentPageView({ page, reportUrl, title, slug }: {
  page: Page | null; reportUrl?: string; title: string; slug: string;
}) {
  const path = `/${slug}`;
  const form = formPages[slug];
  return <div className="container page-content narrow">
    <Breadcrumbs crumbs={[{ title, path }]} />
    <PageIntro title={title} description={page?.excerpt} />
    {page ? <>
      <RichText html={page.content} />
      <FaqList faqs={readFaqs(page.faqs)} />
      {form && <section className="detail-panel" aria-label={title}><PublicForm kind={form} defaults={reportUrl ? { url: reportUrl } : undefined} /></section>}
    </> : <EmptyState title="This policy is under editorial review" link={{ href: "/contact-us", title: "Contact the team" }} />}
  </div>;
}
