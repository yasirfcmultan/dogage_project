import { resolveOfficialDownload } from "@/lib/distribution";
import { getPublicSecurity } from "@/lib/public-security";
import { consumeLimit, requestIdentity } from "@/lib/rate-limit";

const headers = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
};

function reply(message: string, status: number) {
  return new Response(message, { status, headers });
}

export async function HEAD() {
  return new Response(null, { status: 204, headers });
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const purpose = request.headers.get("sec-purpose") || request.headers.get("purpose") || "";
  if (/\b(?:prefetch|preview|prerender)\b/i.test(purpose)) return HEAD();
  if (!await consumeLimit("downloads", requestIdentity(request.headers), 30, 60_000)) {
    return new Response("Too many download requests. Try again in a minute.", {
      status: 429, headers: { ...headers, "Retry-After": "60" },
    });
  }
  try {
    if (!(await getPublicSecurity()).downloadsEnabled) return reply("Downloads are temporarily unavailable.", 503);
    const destination = await resolveOfficialDownload((await params).id);
    if (!destination) return reply("The official source is unavailable.", 404);
    return new Response(null, { status: 303, headers: { ...headers, Location: destination } });
  } catch {
    return reply("The official source could not be opened. Try again shortly.", 503);
  }
}
