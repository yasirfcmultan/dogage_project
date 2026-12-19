export function requestIsSameOrigin(request: Request) {
  const sendOrigin = request.headers.get("origin");
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite === "cross-site") return false;
  const acceptedOrigins = [new URL(request.url).origin];
  if (process.env.SITE_URL) {
    try {
      acceptedOrigins.push(new URL(process.env.SITE_URL).origin);
    } catch {
      return false;
    }
  }
  return sendOrigin ? acceptedOrigins.includes(sendOrigin) : fetchSite === "same-origin";
}

export class InputError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

export async function boundedBody(request: Request, maxBytes: number) {
  const contentLength = request.headers.get("content-length");
  if (contentLength !== null && (!/^\d+$/.test(contentLength) || Number(contentLength) > maxBytes)) {
    throw new InputError("The request exceeds the allowed size.", 413);
  }
  const reader = request.body?.getReader();
  if (!reader) throw new InputError("The request body is missing.");

  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        throw new InputError("The request exceeds the allowed size.", 413);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks, size);
}

export async function boundedJson(request: Request, maxBytes = 24_000): Promise<unknown> {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    throw new InputError("Use a JSON request body.", 415);
  }
  const body = await boundedBody(request, maxBytes);
  try {
    return JSON.parse(body.toString("utf8")) as unknown;
  } catch {
    throw new InputError("The JSON request body is invalid.");
  }
}
