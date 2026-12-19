import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/seo";
import { getSeoSettings } from "@/lib/seo-settings";

export const dynamic = "force-dynamic";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const settings = await getSeoSettings();
  const privateRoutes = ["/admin", "/api", "/search", "/*/download", "/*?*preview="];
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: privateRoutes },
      ...settings.aiCrawlerRules.map((rule) => rule.allow
        ? { userAgent: rule.userAgent, allow: "/", disallow: privateRoutes }
        : { userAgent: rule.userAgent, disallow: "/" }),
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
