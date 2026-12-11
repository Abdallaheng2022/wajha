// Usage: npm run import-localities   (loads infra/areas/istanbul-areas.json; regenerate it with fetch_overture.py)
import { readFileSync } from "node:fs";
import { db } from "../src/lib/db";
import { importLocalities, type LocalitySource } from "../src/server/services/localities.service";

const file = new URL("../../../infra/areas/istanbul-areas.json", import.meta.url);
const n = await importLocalities(JSON.parse(readFileSync(file, "utf8")) as LocalitySource[]);
console.log(`imported ${n} localities`);
await db.end();
