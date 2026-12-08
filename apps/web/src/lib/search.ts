import { normalize } from "@wajha/search-normalize";
import { db, LOCAL_NOW } from "./db";
import { meiliSearch } from "./meili";

// Interim search over Postgres until Meilisearch indexing lands.
// Brands + categories are small, so we normalize them in memory and cache.
type Dict = {
  brands: { id: string; terms: string[] }[];
  categories: { id: number; terms: string[] }[];
  at: number;
};
let dict: Dict | null = null;

async function loadDict(): Promise<Dict> {
  if (dict && Date.now() - dict.at < 60_000) return dict;
  const [b, c] = await Promise.all([
    db.query(`SELECT id, slug, name_ar, name_tr, name_en FROM brands`),
    db.query(`SELECT id, name_ar, name_tr, name_en, synonyms FROM categories`),
  ]);
  const terms = (...xs: (string | null)[]) =>
    xs.filter(Boolean).map((x) => normalize(x!));
  dict = {
    brands: b.rows.map((r) => ({
      id: r.id,
      terms: terms(r.slug.replace(/-/g, " "), r.name_ar, r.name_tr, r.name_en),
    })),
    categories: c.rows.map((r) => ({
      id: r.id,
      terms: terms(r.name_ar, r.name_tr, r.name_en, ...r.synonyms),
    })),
    at: Date.now(),
  };
  return dict;
}

// Levenshtein distance capped at `max` (early exit).
function within(a: string, b: string, max: number): boolean {
  if (Math.abs(a.length - b.length) > max) return false;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++)
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (Math.min(...cur) > max) return false;
    prev = cur;
  }
  return prev[b.length] <= max;
}

// Typo tolerance like Meilisearch: 1 edit for words of 5+ letters, 2 for 9+.
const typos = (w: string) => (w.length >= 9 ? 2 : w.length >= 5 ? 1 : 0);

const hit = (terms: string[], q: string) =>
  terms.some(
    (t) =>
      t.includes(q) ||
      (q.length >= 3 && q.includes(t)) ||
      q.split(" ").some((qw) => t.split(" ").some((tw) => typos(qw) > 0 && within(qw, tw, typos(qw)))),
  );

export type BranchHit = {
  id: string;
  name: string | null;
  address: string | null;
  lng: number;
  lat: number;
  phone: string | null;
  whatsapp: string | null;
  brand_slug: string;
  brand_name: string;
  verified: boolean;
  open_now: boolean;
  minutes_to_close: number | null;
  distance_m: number | null;
};

type Opts = { q: string; lat?: number; lng?: number; openNow?: boolean; lang: "ar" | "tr" | "en" };

/** Meilisearch for matching + ranking; Postgres for live fields (open now, distance). */
export async function searchBranches(opts: Opts): Promise<BranchHit[]> {
  if (!normalize(opts.q)) return [];
  let ids: string[];
  try {
    ids = await meiliSearch(opts.q, opts.lat, opts.lng);
  } catch (e) {
    console.warn("meilisearch unavailable, falling back to postgres:", (e as Error).message);
    return searchBranchesPg(opts);
  }
  if (!ids.length) return [];
  const rows = await enrich({ ...opts, ids });
  const order = new Map(ids.map((id, i) => [id, i]));
  return rows.sort((a, b) => order.get(a.id)! - order.get(b.id)!);
}

function selectSql(opts: Opts, firstParam: number) {
  const hasPoint = opts.lat != null && opts.lng != null;
  const nameCol = { ar: "name_ar", tr: "name_tr", en: "name_en" }[opts.lang];
  const point = `ST_SetSRID(ST_MakePoint($${firstParam}, $${firstParam + 1}), 4326)`;
  return {
    params: hasPoint ? [opts.lng, opts.lat] : [],
    cols: `b.id, b.name, b.address, ST_X(b.geom) lng, ST_Y(b.geom) lat,
           b.phone, b.whatsapp, r.slug brand_slug,
           coalesce(r.${nameCol}, r.name_tr) brand_name,
           r.verified_at IS NOT NULL verified,
           is_open_at(b.id, ${LOCAL_NOW}) open_now,
           minutes_to_close(b.id, ${LOCAL_NOW}) minutes_to_close,
           ${hasPoint ? `round(ST_Distance(b.geom::geography, ${point}::geography))` : "NULL"}::float distance_m,
           ${hasPoint ? `b.geom <-> ${point}` : "0"} AS knn`,
  };
}

async function enrich(opts: Opts & { ids: string[] }): Promise<BranchHit[]> {
  const sel = selectSql(opts, 2);
  const { rows } = await db.query(
    `SELECT * FROM (SELECT ${sel.cols}
       FROM branches b JOIN brands r ON r.id = b.brand_id
       WHERE b.status = 'active' AND b.id = ANY($1::uuid[])) s
     ${opts.openNow ? "WHERE open_now" : ""}`,
    [opts.ids, ...sel.params],
  );
  return rows.map(({ knn: _k, ...r }) => r as BranchHit);
}

/** Fallback when Meilisearch is down: in-memory dictionary match + Postgres KNN. */
async function searchBranchesPg(opts: Opts): Promise<BranchHit[]> {
  const q = normalize(opts.q);
  const d = await loadDict();
  const brandIds = d.brands.filter((b) => hit(b.terms, q)).map((b) => b.id);
  const catIds = d.categories.filter((c) => hit(c.terms, q)).map((c) => c.id);
  if (!brandIds.length && !catIds.length) return [];
  const sel = selectSql(opts, 3);
  const { rows } = await db.query(
    `SELECT * FROM (SELECT ${sel.cols}
       FROM branches b JOIN brands r ON r.id = b.brand_id
       WHERE b.status = 'active'
         AND (r.id = ANY($1::uuid[]) OR r.category_id = ANY($2::int[]))) s
     ${opts.openNow ? "WHERE open_now" : ""}
     ORDER BY knn, brand_name LIMIT 200`,
    [brandIds, catIds, ...sel.params],
  );
  return rows.map(({ knn: _k, ...r }) => r as BranchHit);
}
