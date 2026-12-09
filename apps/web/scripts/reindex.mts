// Usage: npm run reindex   (full rebuild of the Meilisearch index from Postgres)
import { reindexAll } from "../src/lib/meili";
import { db } from "../src/lib/db";
import { bumpCacheVersion } from "../src/lib/cache";

const n = await reindexAll();
await bumpCacheVersion("search"); // cached rankings point at the old index
console.log(`indexed ${n} branches`);
await db.end();
