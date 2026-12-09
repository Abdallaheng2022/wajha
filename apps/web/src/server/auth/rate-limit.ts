import "server-only";
import { redis, redisReady } from "@/lib/redis";

// Attempt limiter (failed logins, claim requests). Valkey keeps it shared across processes and restarts;
// an in-memory map is the fallback when Valkey is down.
const WINDOW_SEC = 15 * 60;
const MAX_FAILS = 5;
const key = (k: string, ns: string) => `ratelimit:${ns}:${k}`;
const mem = new Map<string, { n: number; until: number }>();

/** Seconds left in the lock, or 0 if not locked. */
export async function isLocked(k: string, ns = "login"): Promise<number> {
  if (redisReady()) {
    try {
      const [n, ttl] = await redis.multi().get(key(k, ns)).ttl(key(k, ns)).exec().then((r) => r!.map((x) => x[1]));
      return Number(n ?? 0) >= MAX_FAILS ? Math.max(Number(ttl), 1) : 0;
    } catch { /* fall back */ }
  }
  const f = mem.get(`${ns}:${k}`);
  if (!f || f.until < Date.now()) return 0;
  return f.n >= MAX_FAILS ? Math.ceil((f.until - Date.now()) / 1000) : 0;
}

export async function recordFailure(k: string, ns = "login") {
  if (redisReady()) {
    try {
      // NX: the window starts at the first failure and is not extended by later ones.
      await redis.multi().incr(key(k, ns)).expire(key(k, ns), WINDOW_SEC, "NX").exec();
      return;
    } catch { /* fall back */ }
  }
  const f = mem.get(`${ns}:${k}`);
  if (!f || f.until < Date.now()) mem.set(`${ns}:${k}`, { n: 1, until: Date.now() + WINDOW_SEC * 1000 });
  else f.n++;
}

export async function clearFailures(k: string, ns = "login") {
  mem.delete(`${ns}:${k}`);
  if (redisReady()) await redis.del(key(k, ns)).catch(() => {});
}
