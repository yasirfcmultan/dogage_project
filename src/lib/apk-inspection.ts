import { createConnection } from "node:net";

export const maximumApkBytes = Math.min(50 * 1024 * 1024, Math.max(
  1024,
  Number(process.env.DOWNLOAD_MAX_BYTES) || 50 * 1024 * 1024,
));

export function apkHasManifest(bytes: Buffer) {
  if (bytes.length < 22 || bytes.readUInt32LE(0) !== 0x04034b50) return false;

  // Locate the end record by its exact comment length, then inspect only the central directory.
  const scanTo = Math.max(0, bytes.length - 65_557);
  let end = bytes.length - 22;
  while (end >= scanTo && (
    bytes.readUInt32LE(end) !== 0x06054b50 || end + 22 + bytes.readUInt16LE(end + 20) !== bytes.length
  )) end -= 1;
  if (end < scanTo || bytes.readUInt32LE(end + 4) !== 0) return false;

  const count = bytes.readUInt16LE(end + 10);
  const directorySize = bytes.readUInt32LE(end + 12);
  const directoryStart = bytes.readUInt32LE(end + 16);
  if (count === 0 || count !== bytes.readUInt16LE(end + 8) || directoryStart + directorySize !== end) return false;

  const names = new Set<string>();
  let cursor = directoryStart;
  let hasManifest = false;
  for (let index = 0; index < count; index += 1) {
    if (cursor + 46 > end || bytes.readUInt32LE(cursor) !== 0x02014b50) return false;
    if ((bytes.readUInt16LE(cursor + 8) & 1) !== 0) return false;
    const nameLength = bytes.readUInt16LE(cursor + 28);
    const entryEnd = cursor + 46 + nameLength + bytes.readUInt16LE(cursor + 30) + bytes.readUInt16LE(cursor + 32);
    const local = bytes.readUInt32LE(cursor + 42);
    if (nameLength === 0 || entryEnd > end || local + 30 > directoryStart || bytes.readUInt32LE(local) !== 0x04034b50) return false;
    const rawName = bytes.subarray(cursor + 46, cursor + 46 + nameLength);
    const name = rawName.toString("utf8");
    if (names.has(name) || /[\\\u0000]/.test(name) || name.startsWith("/") || name.split("/").includes("..")) return false;
    if (bytes.readUInt16LE(local + 26) !== nameLength || !bytes.subarray(local + 30, local + 30 + nameLength).equals(rawName)) return false;
    const dataStart = local + 30 + nameLength + bytes.readUInt16LE(local + 28);
    if (dataStart + bytes.readUInt32LE(cursor + 20) > directoryStart) return false;
    names.add(name);
    if (name === "AndroidManifest.xml" && bytes.readUInt32LE(cursor + 24) > 0) hasManifest = true;
    cursor = entryEnd;
  }
  return cursor === end && hasManifest;
}

export type ScanOutcome = "CLEAN" | "INFECTED" | "ERROR";

export function scanApk(bytes: Buffer): Promise<ScanOutcome> {
  const host = process.env.CLAMAV_HOST;
  const port = Number(process.env.CLAMAV_PORT || 3310);
  if (!host || !Number.isInteger(port) || port < 1 || port > 65535) return Promise.resolve("ERROR");

  return new Promise((resolve) => {
    const socket = createConnection({ host, port, timeout: 20_000 });
    const deadline = setTimeout(() => finish("ERROR"), 90_000);
    let finished = false;
    let offset = 0;
    let response = "";

    function finish(result: ScanOutcome) {
      if (finished) return;
      finished = true;
      clearTimeout(deadline);
      socket.destroy();
      resolve(result);
    }

    function pump() {
      if (finished) return;
      while (offset < bytes.length) {
        const end = Math.min(offset + 64 * 1024, bytes.length);
        const block = Buffer.allocUnsafe(end - offset + 4);
        block.writeUInt32BE(end - offset, 0);
        bytes.copy(block, 4, offset, end);
        offset = end;
        if (!socket.write(block)) {
          socket.once("drain", pump);
          return;
        }
      }
      socket.write(Buffer.alloc(4));
    }

    socket.once("connect", () => {
      socket.write("zINSTREAM\0");
      pump();
    });
    socket.on("data", (data) => {
      response += data.toString("utf8");
      if (response.length > 1024) return finish("ERROR");
      const terminator = response.indexOf("\0");
      if (terminator < 0) return;
      const verdict = response.slice(0, terminator).trim();
      if (verdict === "stream: OK") return finish("CLEAN");
      return finish(/^stream: .+ FOUND$/.test(verdict) ? "INFECTED" : "ERROR");
    });
    socket.once("timeout", () => finish("ERROR"));
    socket.once("error", () => finish("ERROR"));
    socket.once("close", () => finish("ERROR"));
  });
}
