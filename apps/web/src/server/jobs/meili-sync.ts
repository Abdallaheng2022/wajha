import { redis, redisReady } from "@/lib/redis";
import { syncBranches } from "@/lib/meili";

// Queue = a SET of pending branch ids (dedupes repeated edits of the same branch)
// plus a LIST used only as a wake-up signal so the worker can block instead of polling.
const PENDING = "jobs:meili-sync:pending";
const WAKE = "jobs:meili-sync:wake";
const BATCH = 100;

/** Called after a branch changes. Without Valkey it syncs inline so search never goes stale. */
export async function enqueueMeiliSync(ids: string[]) {
  if (!ids.length) return;
  if (redisReady()) {
    try {
      await redis.multi().sadd(PENDING, ...ids).lpush(WAKE, "1").ltrim(WAKE, 0, 0).exec();
      return;
    } catch { /* fall back below */ }
  }
  await syncBranches(ids);
}

/** One worker iteration: wait for work, take a batch, sync it; on failure put it back. */
export async function runMeiliSyncOnce(blockSec = 5): Promise<number> {
  if (!(await redis.scard(PENDING))) await redis.blpop(WAKE, blockSec);
  const ids = await redis.spop(PENDING, BATCH);
  if (!ids.length) return 0;
  try {
    await syncBranches(ids);
    return ids.length;
  } catch (e) {
    await redis.sadd(PENDING, ...ids); // retry on the next iteration
    throw e;
  }
}
