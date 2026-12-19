import { sitemapPage, xmlResponse } from "@/lib/sitemaps";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ section: string }> }) {
  const xml = await sitemapPage((await params).section);
  return xml ? xmlResponse(xml) : new Response("Sitemap not found.", { status: 404 });
}
