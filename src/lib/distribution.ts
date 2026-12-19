import { createHash, randomUUID } from "node:crypto";
import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { z } from "zod";
import { audit, hasPermission, type Actor } from "@/lib/access";
import { apkHasManifest, maximumApkBytes, scanApk } from "@/lib/apk-inspection";
import { db } from "@/lib/db";
import { apkContentType, canDownload, toOfficialUrl } from "@/lib/download-policy";
import { InputError } from "@/lib/http-input";
import { published } from "@/lib/seo";

export { canDownload };

type PermissionInput = { versionId: string; authorizationEvidence: string; authorizationVerified: boolean };
type UploadInput = PermissionInput & { fileName: string; bytes: Buffer };
const idSchema = z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/);
const evidenceSchema = z.string().trim().min(15).max(4000);
const distributePermission = "downloads:manage";
const s3Clients = new Map<string, S3Client>();

function permit(actor: Actor) {
  if (!hasPermission(actor, distributePermission)) throw new InputError("This action requires download management permission.", 403);
}

function validatePermission(input: PermissionInput) {
  const versionId = idSchema.safeParse(input.versionId);
  const evidence = evidenceSchema.safeParse(input.authorizationEvidence);
  if (!versionId.success || !evidence.success || input.authorizationVerified !== true) {
    throw new InputError("Confirm the distribution permission and provide its source before continuing.");
  }
  return { versionId: versionId.data, authorizationEvidence: evidence.data, distributionVerifiedAt: new Date() };
}

function storage(publicEndpoint = false) {
  const bucket = process.env.S3_BUCKET;
  if (!bucket) throw new InputError("Private file storage is unavailable.", 503);
  const endpoint = (publicEndpoint && process.env.S3_PUBLIC_ENDPOINT) || process.env.S3_ENDPOINT;
  const key = endpoint || "aws-default";
  let client = s3Clients.get(key);
  if (!client) {
    const accessKeyId = process.env.S3_ACCESS_KEY_ID;
    const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY;
    client = new S3Client({
      region: process.env.S3_REGION || "us-east-1",
      endpoint,
      forcePathStyle: process.env.S3_FORCE_PATH_STYLE === "true",
      credentials: accessKeyId && secretAccessKey ? { accessKeyId, secretAccessKey } : undefined,
      maxAttempts: 2,
    });
    s3Clients.set(key, client);
  }
  return { client, bucket };
}

function apkFileName(input: string) {
  const basename = input.split(/[\\/]/).at(-1) ?? "";
  const name = basename.normalize("NFKC").replace(/[^a-zA-Z0-9._-]/g, "-").replace(/^[.\-]+/, "");
  if (!name.toLowerCase().endsWith(".apk") || name.length <= 4 || name.length > 120) {
    throw new InputError("Choose an APK with a valid file name.");
  }
  return name;
}

async function markScanError(id: string) {
  return db.downloadFile.update({
    where: { id },
    data: { scanStatus: "ERROR", scannedAt: new Date(), isActive: false },
  });
}

async function processQuarantine(file: { id: string; objectKey: string; sha256: string }, bytes: Buffer) {
  const { client, bucket } = storage();
  const scanStatus = await scanApk(bytes);
  if (scanStatus !== "CLEAN") {
    return db.downloadFile.update({
      where: { id: file.id },
      data: { scanStatus, scannedAt: new Date(), isActive: false },
    });
  }

  const cleanKey = `releases/${file.id}/${file.sha256}.apk`;
  try {
    await client.send(new PutObjectCommand({
      Bucket: bucket, Key: cleanKey, Body: bytes, ContentType: apkContentType, Metadata: { sha256: file.sha256 },
    }), { abortSignal: AbortSignal.timeout(25_000) });
    const clean = await db.downloadFile.update({
      where: { id: file.id },
      data: { objectKey: cleanKey, scanStatus: "CLEAN", scannedAt: new Date(), isActive: false },
    });
    await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: file.objectKey }), {
      abortSignal: AbortSignal.timeout(5000),
    }).catch(() => undefined);
    return clean;
  } catch {
    return markScanError(file.id);
  }
}

export async function createExternalDownload(actor: Actor, input: PermissionInput & { externalUrl: string }) {
  permit(actor);
  const permission = validatePermission(input);
  const externalUrl = toOfficialUrl(input.externalUrl);
  if (!externalUrl) throw new InputError("Provide a public HTTPS link from the publisher or its approved store.");
  const version = await db.appVersion.findUnique({ where: { id: permission.versionId }, select: { id: true } });
  if (!version) throw new InputError("Version not found.", 404);
  const file = await db.downloadFile.create({
    data: { ...permission, kind: "EXTERNAL", externalUrl, fileName: "Official source", scanStatus: "NOT_APPLICABLE", isActive: false },
  });
  await audit(actor, "download.external.create", "download", file.id);
  return file;
}

export async function uploadApk(actor: Actor, input: UploadInput) {
  permit(actor);
  const permission = validatePermission(input);
  const fileName = apkFileName(input.fileName);
  if (input.bytes.byteLength > maximumApkBytes) throw new InputError("The APK exceeds the configured upload limit.", 413);
  if (!apkHasManifest(input.bytes)) throw new InputError("The file is missing a valid APK archive structure.");

  const version = await db.appVersion.findUnique({ where: { id: permission.versionId }, include: { app: true } });
  if (!version) throw new InputError("Version not found.", 404);
  if (!version.app.distributionVerifiedAt || !version.app.authorizationNote?.trim()) {
    throw new InputError("Record verified APK distribution rights on the app before uploading.");
  }
  const { client, bucket } = storage();
  const sha256 = createHash("sha256").update(input.bytes).digest("hex");
  const id = randomUUID();
  const objectKey = `quarantine/${id}/${sha256}.apk`;
  await db.downloadFile.create({
    data: {
      id,
      ...permission,
      kind: "HOSTED",
      objectKey,
      fileName,
      contentType: apkContentType,
      sizeBytes: input.bytes.byteLength,
      sha256,
      scanStatus: "PENDING",
      isActive: false,
    },
  });
  let result;
  try {
    await client.send(new PutObjectCommand({ Bucket: bucket, Key: objectKey, Body: input.bytes, ContentType: apkContentType }), {
      abortSignal: AbortSignal.timeout(25_000),
    });
    result = await processQuarantine({ id, objectKey, sha256 }, input.bytes);
  } catch {
    result = await markScanError(id);
  }
  await audit(actor, "download.apk.upload", "download", id, { scanStatus: result.scanStatus, sha256 });
  return result;
}

export async function retryDownloadScan(actor: Actor, id: string) {
  permit(actor);
  const file = await db.downloadFile.findUnique({ where: { id } });
  if (!file || file.kind !== "HOSTED" || !file.objectKey?.startsWith("quarantine/") || !file.sha256) {
    throw new InputError("Quarantined file not found.", 404);
  }
  const stale = Date.now() - (file.scannedAt ?? file.createdAt).getTime() > 5 * 60_000;
  if (file.scanStatus !== "ERROR" && !(file.scanStatus === "PENDING" && stale)) {
    throw new InputError("This upload cannot be rescanned in its current state.", 409);
  }
  const { client, bucket } = storage();
  const claim = await db.downloadFile.updateMany({
    where: { id, scanStatus: file.scanStatus, scannedAt: file.scannedAt },
    data: { scanStatus: "PENDING", scannedAt: new Date(), isActive: false },
  });
  if (claim.count !== 1) throw new InputError("A scan is already running for this upload.", 409);

  let result;
  try {
    const response = await client.send(new GetObjectCommand({ Bucket: bucket, Key: file.objectKey }), {
      abortSignal: AbortSignal.timeout(25_000),
    });
    if (!response.Body || response.ContentLength == null || response.ContentLength !== file.sizeBytes ||
      response.ContentLength > maximumApkBytes) {
      throw new Error("Unexpected quarantine object size");
    }
    const chunks: Buffer[] = [];
    let length = 0;
    for await (const chunk of response.Body as unknown as AsyncIterable<Uint8Array>) {
      length += chunk.byteLength;
      if (length > maximumApkBytes) throw new Error("Quarantined file exceeds upload limits");
      chunks.push(Buffer.from(chunk));
    }
    const bytes = Buffer.concat(chunks, length);
    if (createHash("sha256").update(bytes).digest("hex") !== file.sha256 || !apkHasManifest(bytes)) {
      throw new Error("Quarantine checksum or APK archive validation failed");
    }
    result = await processQuarantine({ id, objectKey: file.objectKey, sha256: file.sha256 }, bytes);
  } catch {
    result = await markScanError(id);
  }
  await audit(actor, "download.apk.rescan", "download", id, { scanStatus: result.scanStatus });
  return result;
}

export async function setDownloadActive(actor: Actor, id: string, isActive: boolean) {
  permit(actor);
  const file = await db.downloadFile.findUnique({ where: { id }, include: { version: { include: { app: true } } } });
  if (!file) throw new InputError("Download file not found.", 404);
  if (isActive && !canDownload({ ...file, isActive: true }, file.version.app)) {
    throw new InputError("Only verified official links or authorized, scanned APKs can be activated.");
  }
  const result = await db.downloadFile.update({
    where: { id },
    data: { isActive },
  });
  await audit(actor, isActive ? "download.activate" : "download.deactivate", "download", id);
  return result;
}

export async function resolveDownload(id: string) {
  if (!idSchema.safeParse(id).success) return { destination: null, returnPath: "/latest-updates" };
  const file = await db.downloadFile.findFirst({
    where: { id, version: { app: { post: published() } } },
    include: { version: { include: { app: { include: { post: true } } } } },
  });
  if (!file) return { destination: null, returnPath: "/latest-updates" };

  const app = file.version.app;
  const path = `/${app.type === "APP" ? "apps" : "games"}/${app.post.slug}/download`;
  let destination: string | null = null;
  if (canDownload(file, app)) {
    try {
      if (file.kind === "EXTERNAL") {
        destination = toOfficialUrl(file.externalUrl);
      } else if (file.objectKey && file.fileName) {
        const { client, bucket } = storage();
        const head = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: file.objectKey }), {
          abortSignal: AbortSignal.timeout(5000),
        });
        if (head.ContentLength !== file.sizeBytes || head.Metadata?.sha256 !== file.sha256) {
          throw new Error("Release object metadata mismatch");
        }
        const signing = storage(true);
        const command = new GetObjectCommand({
          Bucket: signing.bucket,
          Key: file.objectKey,
          ResponseContentType: apkContentType,
          ResponseCacheControl: "private, no-store",
          ResponseContentDisposition: `attachment; filename="${apkFileName(file.fileName)}"`,
        });
        const expiresIn = Math.trunc(Math.max(60, Math.min(600, Number(process.env.DOWNLOAD_TTL_SECONDS) || 300)));
        destination = await getSignedUrl(signing.client, command, { expiresIn });
      }
    } catch {
      destination = null;
    }
  }

  const available = await db.$transaction(async (tx) => {
    const current = destination ? await tx.downloadFile.findFirst({
      where: { id, objectKey: file.objectKey, externalUrl: file.externalUrl, version: { app: { post: published() } } },
      include: { version: { include: { app: true } } },
    }) : null;
    const ready = current !== null && canDownload(current, current.version.app);
    await tx.downloadEvent.create({
      data: { appId: app.id, downloadFileId: file.id, outcome: ready ? "STARTED" : "FAILED", path },
    });
    if (ready) await tx.app.update({ where: { id: app.id }, data: { downloadCount: { increment: 1 } } });
    return ready;
  });
  return { destination: available ? destination : null, returnPath: path };
}

export async function resolveOfficialDownload(id: string) {
  if (!idSchema.safeParse(id).success) return null;
  return db.$transaction(async (tx) => {
    const app = await tx.app.findFirst({
      where: { id, post: published() },
      select: { id: true, type: true, officialUrl: true, post: { select: { slug: true } } },
    });
    if (!app) return null;
    const destination = toOfficialUrl(app.officialUrl);
    const path = `/${app.type === "APP" ? "apps" : "games"}/${app.post.slug}/download`;
    await tx.downloadEvent.create({
      data: { appId: app.id, outcome: destination ? "STARTED" : "FAILED", path },
    });
    if (destination) await tx.app.update({ where: { id: app.id }, data: { downloadCount: { increment: 1 } } });
    return destination;
  });
}
