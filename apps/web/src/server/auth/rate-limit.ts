import "server-only";

// In-memory limiter for failed logins (single process). Moves to Valkey in the caching step.
const WINDOW_MS = 15 * 60_000;
const MAX_FAILS = 5;
const fails = new Map<string, { n: number; until: number }>();

export function isLocked(key: string): number {
  const f = fails.get(key);
  if (!f || f.until < Date.now()) return 0;
  return f.n >= MAX_FAILS ? Math.ceil((f.until - Date.now()) / 1000) : 0;
}

export function recordFailure(key: string) {
  const f = fails.get(key);
  if (!f || f.until < Date.now()) fails.set(key, { n: 1, until: Date.now() + WINDOW_MS });
  else f.n++;
}

export const clearFailures = (key: string) => fails.delete(key);
