import { AccessError, requirePermission } from "@/lib/access";
import { maximumApkBytes } from "@/lib/apk-inspection";
import { uploadApk } from "@/lib/distribution";
import { boundedBody, InputError, requestIsSameOrigin } from "@/lib/http-input";
import { consumeLimit } from "@/lib/rate-limit";

export const maxDuration = 180;
const privateHeaders = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" };

export async function POST(request: Request) {
  if (!requestIsSameOrigin(request)) {
    return Response.json({ error: "This upload request could not be verified." }, { status: 403, headers: privateHeaders });
  }
  try {
    const actor = await requirePermission("downloads:manage");
    if (!await consumeLimit("apk-uploads", actor.id, 8, 15 * 60_000)) {
      throw new InputError("Too many upload attempts. Try again in 15 minutes.", 429);
    }
    const contentType = request.headers.get("content-type");
    if (!contentType?.toLowerCase().startsWith("multipart/form-data;")) throw new InputError("Choose an APK to upload.", 415);
    const body = await boundedBody(request, maximumApkBytes + 32_768);
    let form: FormData;
    try {
      form = await new Response(new Uint8Array(body), { headers: { "Content-Type": contentType } }).formData();
    } catch {
      throw new InputError("The upload form is invalid.");
    }
    const file = form.get("file");
    const versionId = form.get("versionId");
    const authorizationEvidence = form.get("authorizationEvidence");
    if (!(file instanceof File) || !file.size || typeof versionId !== "string" || typeof authorizationEvidence !== "string") {
      throw new InputError("Provide an APK, a version and a record of distribution authorization.");
    }
    if (file.size > maximumApkBytes) throw new InputError("The APK exceeds the configured upload limit.", 413);
    const { id, scanStatus, sha256 } = await uploadApk(actor, {
      versionId,
      authorizationEvidence,
      authorizationVerified: form.get("authorizationVerified") === "true",
      bytes: Buffer.from(await file.arrayBuffer()),
      fileName: file.name,
    });
    return Response.json({ id, scanStatus, sha256 }, { status: 201, headers: privateHeaders });
  } catch (error) {
    const known = error instanceof InputError || error instanceof AccessError;
    const status = known ? error.status : 503;
    return Response.json({ error: known ? error.message : "The upload could not be processed." }, { status, headers: privateHeaders });
  }
}
