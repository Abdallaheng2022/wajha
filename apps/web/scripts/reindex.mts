// Usage: npm run reindex   (full rebuild of the Meilisearch index from Postgres)
import { reindexAll } from "../src/lib/meili";
import { db } from "../src/lib/db";

const n = await reindexAll();
console.log(`indexed ${n} branches`);
await db.end();
