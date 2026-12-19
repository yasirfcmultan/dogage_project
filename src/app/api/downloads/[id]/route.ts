import { resolveDownload } from "@/lib/distribution";
import { requestIsSameOrigin } from "@/lib/http-input";
import { getPublicSecurity } from "@/lib/public-security";
import { consumeLimit, requestIdentity } from "@/lib/rate-limit";

const privateHeaders = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
};
const htmlEscapes: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (character) => htmlEscapes[character]);

function continuation(url: string, returnPath: string, ready: boolean, status: number) {
  const heading = ready ? "Your download link is ready" : "The download is unavailable";
  const message = ready ? "Continue to the download source." : "Return to the catalog for other available versions.";
  return new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${heading} | Droidfield</title></head><body style="font:1rem/1.6 system-ui,sans-serif;max-width:40rem;margin:8vh auto;padding:1rem"><main><h1>${heading}</h1><p>${message}</p>${ready ? `<p><a rel="noreferrer" href="${escapeHtml(url)}">Continue to download</a></p>` : ""}<p><a href="${escapeHtml(returnPath)}">Return to Droidfield</a></p></main></body></html>`,
    { status, headers: { ...privateHeaders, "Content-Type": "text/html; charset=utf-8" } },
  );
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const json = request.headers.get("accept")?.includes("application/json");
  const failure = (message: string, status: number, returnPath = "/latest-updates") => (
    json ? Response.json({ error: message }, { status, headers: privateHeaders })
      : continuation("", returnPath, false, status)
  );
  if (!requestIsSameOrigin(request)) return failure("This request could not be verified.", 403);
  if (!await consumeLimit("downloads", requestIdentity(request.headers), 30, 60_000)) {
    return failure("Too many download requests. Try again in a minute.", 429);
  }
  try {
    if (!(await getPublicSecurity()).downloadsEnabled) return failure("Downloads are temporarily unavailable.", 503);
    const { destination, returnPath } = await resolveDownload((await params).id);
    if (!destination) return failure("This download is unavailable. Check the listing for other versions.", 404, returnPath);
    return json ? Response.json({ url: destination }, { headers: privateHeaders })
      : continuation(destination, returnPath, true, 200);
  } catch {
    return failure("The download could not be started. Try again shortly.", 503);
  }
}
