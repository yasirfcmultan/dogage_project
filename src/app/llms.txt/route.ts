import { absoluteUrl } from "@/lib/seo";
import { getSeoSettings } from "@/lib/seo-settings";

export const dynamic = "force-dynamic";

export async function GET() {
  const settings = await getSeoSettings();
  if (!settings.llmsEnabled) return new Response("Not found.", { status: 404 });
  const description = settings.description?.replace(/[\r\n]+/g, " ")
    || "Droidfield is an editorial catalog of Android apps, games and guides.";
  const body = [
    "# Droidfield",
    "",
    `> ${description}`,
    "",
    "## Catalog and guides",
    "",
    `- [Android apps](${absoluteUrl("/apps")})`,
    `- [Android games](${absoluteUrl("/games")})`,
    `- [Latest updates](${absoluteUrl("/latest-updates")})`,
    `- [Guides](${absoluteUrl("/blog")})`,
    `- [About Droidfield](${absoluteUrl("/about-us")})`,
    "",
  ];
  return new Response(body.join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=300" },
  });
}
