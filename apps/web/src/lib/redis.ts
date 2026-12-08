import Redis from "ioredis";
import { env } from "@/lib/env";

// Valkey (Redis-compatible). Optional by design: if it is down, callers fall back
// (no cache, in-memory limiter, inline index sync) instead of failing the request.
const g = globalThis as unknown as { __wajhaRedis?: Redis };

export const redis =
  g.__wajhaRedis ??
  new Redis(env.REDIS_URL, {
    lazyConnect: false,
    enableOfflineQueue: false,   // fail fast while disconnected instead of queueing commands
    maxRetriesPerRequest: 1,
    retryStrategy: (n) => Math.min(n * 500, 5000),
  });

let warned = false;
redis.on("error", (e) => { if (!warned) { console.warn("valkey unavailable:", e.message); warned = true; } });
redis.on("ready", () => { warned = false; });

if (env.NODE_ENV !== "production") g.__wajhaRedis = redis;

export const redisReady = () => redis.status === "ready";
