import { z } from "zod";
import { AccessError, requirePermission } from "@/lib/access";
import { db } from "@/lib/db";
import { boundedJson, InputError, requestIsSameOrigin } from "@/lib/http-input";
import { consumeLimit } from "@/lib/rate-limit";

const payloadSchema = z.object({
  id: z.string().max(100).optional(),
  title: z.string().trim().max(160),
  description: z.string().trim().max(400),
});

export async function POST(request: Request) {
  if (!requestIsSameOrigin(request)) return new Response(null, { status: 403 });
  try {
    const actor = await requirePermission("seo:manage");
    if (!await consumeLimit("admin:seo-check", actor.id, 70, 60_000)) return new Response(null, { status: 429 });
    const { id, title, description } = payloadSchema.parse(await boundedJson(request, 4096));
    const others = id ? { id: { not: id } } : {};
    const [duplicateTitle, duplicateDescription] = await Promise.all([
      title ? db.seoMetadata.count({ where: { ...others, title: { equals: title, mode: "insensitive" } } }) : 0,
      description ? db.seoMetadata.count({ where: { ...others, description: { equals: description, mode: "insensitive" } } }) : 0,
    ]);
    return Response.json({ duplicateTitle: duplicateTitle > 0, duplicateDescription: duplicateDescription > 0 }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AccessError || error instanceof InputError) return new Response(null, { status: error.status });
    return new Response(null, { status: error instanceof z.ZodError ? 422 : 503 });
  }
}
