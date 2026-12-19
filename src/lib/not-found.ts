import { headers } from "next/headers";
import { db } from "@/lib/db";
import { consumeLimit, requestIdentity } from "@/lib/rate-limit";

export async function recordNotFound() {
  const requestHeaders = await headers();
  const path = requestHeaders.get("x-droidfield-path");
  if (!path || path.length > 300 || !path.startsWith("/")) return;
  try {
    if (!await consumeLimit("not-found", requestIdentity(requestHeaders), 120, 60_000)) return;
    await db.notFoundEvent.upsert({
      where: { path },
      create: { path },
      update: { hits: { increment: 1 }, lastSeenAt: new Date() },
    });
  } catch {
    // A telemetry failure should never interrupt the error page.
  }
}
