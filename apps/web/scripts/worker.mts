// Background worker: npm run worker -w @wajha/web
// Processes the Meilisearch sync queue in batches, with exponential backoff on errors.
import { runMeiliSyncOnce } from "../src/server/jobs/meili-sync";
import { redis } from "../src/lib/redis";
import { db } from "../src/lib/db";

let stop = false;
for (const s of ["SIGINT", "SIGTERM"] as const) process.on(s, () => { stop = true; });

let backoff = 1000;
console.log("worker: meili-sync started");
while (!stop) {
  try {
    if (redis.status !== "ready") { await new Promise((r) => setTimeout(r, 1000)); continue; }
    const n = await runMeiliSyncOnce();
    if (n) console.log(`worker: synced ${n} branch(es)`);
    backoff = 1000;
  } catch (e) {
    console.error("worker: error, retrying in", backoff, "ms:", (e as Error).message);
    await new Promise((r) => setTimeout(r, backoff));
    backoff = Math.min(backoff * 2, 60_000);
  }
}
redis.disconnect();
await db.end();
console.log("worker: stopped");
