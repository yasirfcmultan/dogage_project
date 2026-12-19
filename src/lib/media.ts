import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import sharp from "sharp";
import { audit, type Actor } from "@/lib/access";
import { db } from "@/lib/db";
import { StudioError } from "@/lib/admin/errors";

const maxBytes = 5 * 1024 * 1024;

function storage() {
  const { S3_ENDPOINT, S3_REGION, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, S3_FORCE_PATH_STYLE } = process.env;
  if (!S3_BUCKET) throw new StudioError("Connect object storage before adding images.");
  const client = new S3Client({
    endpoint: S3_ENDPOINT,
    region: S3_REGION || "us-east-1",
    forcePathStyle: S3_FORCE_PATH_STYLE === "true",
    credentials: S3_ACCESS_KEY_ID && S3_SECRET_ACCESS_KEY ? { accessKeyId: S3_ACCESS_KEY_ID, secretAccessKey: S3_SECRET_ACCESS_KEY } : undefined,
    maxAttempts: 2,
  });
  return { client, bucket: S3_BUCKET };
}

export async function addImage(actor: Actor, file: File, alt: string) {
  if (!file.size || file.size > maxBytes) throw new StudioError("Choose a PNG, JPEG, WebP or AVIF image up to 5 MiB.");
  let image;
  try {
    const source = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 30_000_000, failOn: "error" });
    const metadata = await source.metadata();
    if (!["png", "jpeg", "webp", "heif"].includes(metadata.format) || (metadata.pages ?? 1) > 1) throw new Error("Unsupported image");
    image = await source.rotate().resize({ width: 1920, height: 1920, fit: "inside", withoutEnlargement: true }).webp({ quality: 84 }).toBuffer({ resolveWithObject: true });
  } catch {
    throw new StudioError("Choose a valid single-frame PNG, JPEG, WebP or AVIF image.");
  }
  const id = crypto.randomUUID();
  const key = `media/${id}.webp`;
  const { client, bucket } = storage();
  try {
    await client.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: image.data, ContentType: "image/webp" }), { abortSignal: AbortSignal.timeout(15_000) });
    return await db.$transaction(async (tx) => {
      const record = await tx.media.create({ data: {
        id, key, url: `/api/media/${id}`, fileName: file.name.replace(/[\u0000-\u001f]/g, "").slice(0, 160) || "image.webp",
        contentType: "image/webp", sizeBytes: image.info.size, alt, width: image.info.width, height: image.info.height, uploadedById: actor.id,
      } });
      await audit(actor, "media.upload", "Media", record.id, { sizeBytes: record.sizeBytes }, tx);
      return record;
    });
  } catch (error) {
    const linked = await db.media.findUnique({ where: { id }, select: { id: true } }).catch(() => "unavailable");
    if (linked === null) await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }), { abortSignal: AbortSignal.timeout(5000) }).catch(() => undefined);
    throw error;
  } finally {
    client.destroy();
  }
}

export async function getImage(id: string) {
  const record = await db.media.findUnique({ where: { id }, select: { key: true } });
  if (!record?.key || record.key !== `media/${id}.webp`) return null;
  const { client, bucket } = storage();
  try {
    const object = await client.send(new GetObjectCommand({ Bucket: bucket, Key: record.key }), { abortSignal: AbortSignal.timeout(12_000) });
    return object.Body ? Buffer.from(await object.Body.transformToByteArray()) : null;
  } finally {
    client.destroy();
  }
}
