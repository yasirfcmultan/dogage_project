import { createHash } from "node:crypto";
import { isIP } from "node:net";
import Redis from "ioredis";

type Limit = { count: number; expires: number };
type LimitState = { appRedis?: Redis; connectingRedis?: Promise<void>; localLimits?: Map<string, Limit> };
const globalState = globalThis as typeof globalThis & LimitState;
const redisScript = `
local value = redis.call("INCR", KEYS[1])
if value == 1 then redis.call("PEXPIRE", KEYS[1], ARGV[1]) end
return value
`;

function redisClient() {
  if (!process.env.REDIS_URL) return undefined;
  if (!globalState.appRedis) {
    const client = new Redis(process.env.REDIS_URL, {
      connectTimeout: 2000,
      commandTimeout: 2500,
      enableOfflineQueue: false,
      lazyConnect: true,
      maxRetriesPerRequest: 1,
    });
    client.on("error", () => undefined);
    globalState.appRedis = client;
  }
  return globalState.appRedis;
}

export function requestIdentity(headers: Pick<Headers, "get">) {
  // Only enable this when the upstream proxy strips inbound forwarding headers.
  if (process.env.TRUST_PROXY_HEADERS !== "true") return "shared";
  const forwarded = headers.get("x-forwarded-for")?.split(",").at(-1)?.trim();
  const ip = headers.get("x-real-ip")?.trim() || forwarded;
  return ip && isIP(ip) ? ip : "shared";
}

export async function consumeLimit(bucket: string, identity: string, limit: number, periodMs: number) {
  const hash = createHash("sha256").update(identity).digest("hex").slice(0, 32);
  const key = `droidfield:rl:${bucket}:${hash}`;
  const redis = redisClient();
  if (redis?.status === "wait") {
    globalState.connectingRedis = redis.connect().catch(() => undefined).finally(() => {
      globalState.connectingRedis = undefined;
    });
  }
  if (globalState.connectingRedis) await globalState.connectingRedis;

  if (redis?.status === "ready") {
    try {
      const count = await redis.eval(redisScript, 1, key, periodMs);
      return Number(count) <= limit;
    } catch {
      // Production requests fail closed while the shared limit store is unavailable.
    }
  }

  if (process.env.NODE_ENV === "production" && process.env.ALLOW_LOCAL_RATE_LIMIT !== "true") return false;
  const local = globalState.localLimits ??= new Map();
  const now = Date.now();
  if (local.size >= 4096) {
    for (const [entryKey, entry] of local) {
      if (entry.expires <= now) local.delete(entryKey);
    }
    if (local.size >= 4096 && !local.has(key)) return false;
  }
  const previous = local.get(key);
  const state = previous && previous.expires > now ? previous : { count: 0, expires: now + periodMs };
  state.count += 1;
  local.set(key, state);
  return state.count <= limit;
}
