export const apkContentType = "application/vnd.android.package-archive";

type DeliveryFile = {
  kind: string;
  isActive: boolean;
  authorizationEvidence?: string | null;
  distributionVerifiedAt?: Date | null;
  scanStatus: string;
  externalUrl?: string | null;
  objectKey?: string | null;
  sha256?: string | null;
  scannedAt?: Date | null;
};

type DistributionApp = {
  authorizationNote?: string | null;
  distributionVerifiedAt?: Date | null;
};

export function toOfficialUrl(value: string | null | undefined) {
  if (!value || value.length > 2048) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
    if (!/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(url.hostname) || /^[\d.]+$/.test(url.hostname)) return null;
    if (/\.(?:local|localhost|internal|invalid|example|test|onion)$/i.test(url.hostname)) return null;
    return url.href;
  } catch {
    return null;
  }
}

export function canDownload(file: DeliveryFile, app?: DistributionApp) {
  if (!file.isActive || !file.distributionVerifiedAt || !file.authorizationEvidence?.trim()) return false;
  if (file.kind === "EXTERNAL") {
    return file.scanStatus === "NOT_APPLICABLE" && Boolean(toOfficialUrl(file.externalUrl));
  }
  return Boolean(
    file.kind === "HOSTED" &&
    app?.distributionVerifiedAt &&
    app.authorizationNote?.trim() &&
    file.scanStatus === "CLEAN" &&
    file.scannedAt &&
    file.objectKey?.startsWith("releases/") &&
    file.sha256 &&
    /^[a-f0-9]{64}$/.test(file.sha256),
  );
}
