import { readFile } from "node:fs/promises";
import { env } from "@/lib/env";
import { reindexAll } from "@/lib/meili";
import { bumpCacheVersion } from "@/lib/cache";
import { groupBrands, type OsmElement } from "@/server/osm/osm-map";
import { applyOsmImport } from "@/server/repositories/osm.repository";

// Branded shops and amenities inside Istanbul province (ISO 3166-2: TR-34).
const QUERY = `[out:json][timeout:240];
area["ISO3166-2"="TR-34"]["admin_level"="4"]->.a;
nwr["brand"](area.a)[~"^(amenity|shop)$"~"."];
out center tags;`;

export async function fetchOverpass(): Promise<OsmElement[]> {
  const res = await fetch(env.OVERPASS_URL, {
    method: "POST",
    // Overpass asks clients to identify themselves; a generic name is enough.
    headers: { "content-type": "application/x-www-form-urlencoded", "user-agent": "wajha-osm-import/1.0" },
    body: new URLSearchParams({ data: QUERY }),
    signal: AbortSignal.timeout(300_000),
  });
  if (!res.ok) throw new Error(`overpass ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return ((await res.json()) as { elements: OsmElement[] }).elements;
}

export async function loadFile(path: string): Promise<OsmElement[]> {
  return (JSON.parse(await readFile(path, "utf8")) as { elements: OsmElement[] }).elements;
}

export function planOsmImport(elements: OsmElement[], minBranches: number) {
  const brands = groupBrands(elements, minBranches);
  return { brands, branches: brands.reduce((n, b) => n + b.branches.length, 0) };
}

export async function runOsmImport(elements: OsmElement[], minBranches: number) {
  const { brands } = planOsmImport(elements, minBranches);
  const result = await applyOsmImport(brands);
  const indexed = await reindexAll();
  await bumpCacheVersion("search");
  return { ...result, indexed };
}
