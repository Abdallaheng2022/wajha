import { normalize } from "@wajha/search-normalize";
import { tiersFrom, type RankedId } from "@/server/search/rerank";
import { db } from "./db";
import { env } from "./env";

// Meilisearch over plain fetch (no SDK). All text is normalized by the same
// function at index and query time; synonyms come from the categories table.
const URL_ = env.MEILI_URL;
const KEY = env.MEILI_MASTER_KEY;
export const INDEX = "branches";

async function meili<T = unknown>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${URL_}${path}`, {
    ...init,
    headers: { "content-type": "application/json", authorization: `Bearer ${KEY}`, ...init.headers },
    signal: init.signal ?? AbortSignal.timeout(3000),
  });
  if (!res.ok) throw new Error(`meili ${res.status}: ${await res.text()}`);
  return res.json() as Promise<T>;
}

async function waitTask(taskUid: number) {
  for (let i = 0; i < 600; i++) {
    const t = await meili<{ status: string; error?: unknown }>(`/tasks/${taskUid}`);
    if (t.status === "succeeded") return;
    if (t.status === "failed" || t.status === "canceled") throw new Error(JSON.stringify(t.error));
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`meili task ${taskUid} timed out`);
}

type Task = { taskUid: number };

const uniq = (xs: (string | null | undefined)[]) =>
  [...new Set(xs.filter((x): x is string => !!x).map(normalize).filter(Boolean))];

/** Build synonym groups: every term of a category maps to all its other terms. */
async function buildSynonyms(): Promise<Record<string, string[]>> {
  const { rows } = await db.query(`SELECT name_ar, name_tr, name_en, synonyms FROM categories`);
  const syn: Record<string, string[]> = {};
  for (const r of rows) {
    const group = uniq([r.name_ar, r.name_tr, r.name_en, ...r.synonyms]);
    for (const t of group) syn[t] = [...new Set([...(syn[t] ?? []), ...group.filter((x) => x !== t)])];
  }
  return syn;
}

const DOC_SQL = `
  SELECT b.id, b.brand_id, b.name, b.address, ST_X(b.geom) lng, ST_Y(b.geom) lat,
         r.slug, r.name_ar, r.name_tr, r.name_en,
         c.name_ar c_ar, c.name_tr c_tr, c.name_en c_en
  FROM branches b JOIN brands r ON r.id = b.brand_id
  LEFT JOIN categories c ON c.id = r.category_id
  WHERE b.status = 'active' AND NOT r.blocked`;

type Row = Record<string, string | number | null>;

function toDoc(r: Row) {
  return {
    id: r.id,
    brand_id: r.brand_id,
    brand: uniq([r.name_ar as string, r.name_tr as string, r.name_en as string,
                 (r.slug as string)?.replace(/-/g, " ")]),
    category: uniq([r.c_ar as string, r.c_tr as string, r.c_en as string]),
    branch: uniq([r.name as string, r.address as string]),
    _geo: { lat: r.lat, lng: r.lng },
  };
}

export async function configureIndex() {
  await meili<Task>("/indexes", { method: "POST", body: JSON.stringify({ uid: INDEX, primaryKey: "id" }) })
    .then((t) => waitTask(t.taskUid))
    .catch((e) => { if (!String(e).includes("index_already_exists")) throw e; });
  const t = await meili<Task>(`/indexes/${INDEX}/settings`, {
    method: "PATCH",
    body: JSON.stringify({
      searchableAttributes: ["brand", "category", "branch"],
      filterableAttributes: ["_geo", "brand_id"],
      sortableAttributes: ["_geo"],
      // Every matched word with no typo counts as equally relevant, then nearest first:
      // "ماركت" must give the closest supermarket, not the one with "Market" in its name.
      rankingRules: ["words", "typo", "sort", "proximity", "attribute", "exactness"],
      synonyms: await buildSynonyms(),
      typoTolerance: { minWordSizeForTypos: { oneTypo: 4, twoTypos: 8 } },
      pagination: { maxTotalHits: 1000 },
    }),
  });
  await waitTask(t.taskUid);
}

/** Full rebuild. Fine up to tens of thousands of branches. */
export async function reindexAll(): Promise<number> {
  await configureIndex();
  const { rows } = await db.query(DOC_SQL);
  const del = await meili<Task>(`/indexes/${INDEX}/documents`, { method: "DELETE" });
  await waitTask(del.taskUid);
  for (let i = 0; i < rows.length; i += 1000) {
    const t = await meili<Task>(`/indexes/${INDEX}/documents`, {
      method: "POST", body: JSON.stringify(rows.slice(i, i + 1000).map(toDoc)),
    });
    await waitTask(t.taskUid);
  }
  return rows.length;
}

/** Incremental: call after a brand edits branches. Hidden/closed branches are removed. */
export async function syncBranches(ids: string[]) {
  if (!ids.length) return;
  const { rows } = await db.query(`${DOC_SQL} AND b.id = ANY($1::uuid[])`, [ids]);
  const keep = new Set(rows.map((r) => r.id));
  const gone = ids.filter((id) => !keep.has(id));
  if (rows.length)
    await meili(`/indexes/${INDEX}/documents`, { method: "POST", body: JSON.stringify(rows.map(toDoc)) });
  if (gone.length)
    await meili(`/indexes/${INDEX}/documents/delete-batch`, { method: "POST", body: JSON.stringify(gone) });
}

/** Returns matching branch ids, best first (relevance, then distance). */
export async function meiliSearch(q: string, lat?: number, lng?: number): Promise<RankedId[]> {
  const res = await meili<{ hits: Parameters<typeof tiersFrom>[0] }>(`/indexes/${INDEX}/search`, {
    method: "POST",
    body: JSON.stringify({
      q: normalize(q),
      limit: 200,
      attributesToRetrieve: ["id"],
      showRankingScoreDetails: true, // relevance tiers, for exact-distance re-ranking
      ...(lat != null && lng != null ? { sort: [`_geoPoint(${lat},${lng}):asc`] } : {}),
    }),
  });
  return tiersFrom(res.hits);
}
