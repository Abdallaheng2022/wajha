// Seeds chain branches in Istanbul from OpenStreetMap (ODbL, © OpenStreetMap contributors).
// Usage: npm run import-osm -- [--file osm.json] [--min 2] [--dry-run]
// Safe to re-run: claimed (verified) and hand-entered brands are never touched,
// and OSM branches that disappeared are hidden, not deleted.
import { parseArgs } from "node:util";
import { db } from "../src/lib/db";
import { fetchOverpass, loadFile, planOsmImport, runOsmImport } from "../src/server/services/osm-import.service";

const { values } = parseArgs({ options: {
  file: { type: "string" }, min: { type: "string", default: "2" }, "dry-run": { type: "boolean", default: false },
} });
const min = Math.max(1, Number(values.min) || 2);

console.log(values.file ? `reading ${values.file}` : "downloading from Overpass (about 30s)...");
const elements = values.file ? await loadFile(values.file) : await fetchOverpass();
const plan = planOsmImport(elements, min);
console.log(`${elements.length} OSM places → ${plan.brands.length} chains, ${plan.branches} branches (min ${min})`);

if (values["dry-run"]) {
  for (const b of plan.brands.slice(0, 30))
    console.log(`  ${String(b.branches.length).padStart(4)}  ${b.name_tr}  [${b.category}]${b.name_ar ? "  " + b.name_ar : ""}`);
} else {
  const r = await runOsmImport(elements, min);
  console.log(`brands: +${r.brandsCreated} new, ${r.brandsUpdated} refreshed, ${r.brandsSkipped.length} skipped (claimed/manual)`);
  console.log(`branches: ${r.branchesUpserted} saved, ${r.branchesHidden} hidden; search index: ${r.indexed}`);
}
await db.end();
process.exit(0);
