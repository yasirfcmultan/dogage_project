import { type NextFetchEvent, type NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { redirectDestination } from "@/lib/path";

export async function middleware(request: NextRequest, event: NextFetchEvent) {
  const { pathname } = request.nextUrl;
  if (!/^\/admin(?:\/|$)/.test(pathname) && (request.method === "GET" || request.method === "HEAD")) {
    try {
      const redirect = await db.redirect.findUnique({ where: { sourcePath: pathname } });
      const destination = redirect?.enabled && redirectDestination(redirect.targetPath);
      if (redirect && destination && destination.split(/[?#]/)[0] !== pathname) {
        event.waitUntil(db.redirect.updateMany({
          where: { id: redirect.id },
          data: { hits: { increment: 1 } },
        }).catch(() => undefined));
        return NextResponse.redirect(new URL(destination, request.nextUrl.origin), redirect.statusCode === 301 ? 301 : 302);
      }
    } catch {
      // Continue to the requested route if the redirect store is unavailable.
    }
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-droidfield-path", pathname);
  const nonce = randomBytes(18).toString("base64");
  const policy = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' https://www.googletagmanager.com${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "media-src 'self' https:",
    "connect-src 'self' https://www.google-analytics.com https://analytics.google.com https://*.google-analytics.com https://www.googletagmanager.com",
    "frame-src https://www.youtube-nocookie.com https://player.vimeo.com",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
  ].join("; ");
  requestHeaders.set("content-security-policy", policy);
  requestHeaders.set("x-nonce", nonce);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

export const config = {
  runtime: "nodejs",
  matcher: ["/((?!api/|_next/|assets/|sitemaps/|sitemap[.]xml|robots[.]txt|llms[.]txt|favicon[.]ico|.*[.][a-zA-Z0-9]{2,8}$).*)"],
};
