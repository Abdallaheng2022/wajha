import { redis, redisReady } from "@/lib/redis";

/** Read-through JSON cache. Any Valkey error degrades to calling `load` directly. */
export async function cached<T>(key: string, ttlSec: number, load: () => Promise<T>): Promise<T> {
  if (redisReady()) {
    try {
      const hit = await redis.get(key);
      if (hit !== null) return JSON.parse(hit) as T;
    } catch { /* fall through */ }
  }
  const value = await load();
  if (redisReady()) redis.set(key, JSON.stringify(value), "EX", ttlSec).catch(() => {});
  return value;
}

/** Namespace version: bumping it invalidates every key built with it, without SCAN/DEL. */
export async function cacheVersion(ns: string): Promise<string> {
  if (!redisReady()) return "0";
  return (await redis.get(`v:${ns}`).catch(() => null)) ?? "0";
}

export async function bumpCacheVersion(ns: string) {
  if (redisReady()) await redis.incr(`v:${ns}`).catch(() => {});
}
