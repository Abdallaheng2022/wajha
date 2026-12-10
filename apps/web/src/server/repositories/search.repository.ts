import { db, LOCAL_NOW } from "@/lib/db";
import type { BranchHit, Lang } from "@/types/branch";

export type GeoFilter = { lat?: number; lng?: number; openNow?: boolean; lang: Lang };

export async function findDictionarySources() {
  const [b, c] = await Promise.all([
    db.query<{ id: string; slug: string; name_ar: string | null; name_tr: string; name_en: string | null }>(
      `SELECT id, slug, name_ar, name_tr, name_en FROM brands WHERE NOT blocked`,
    ),
    db.query<{ id: number; name_ar: string; name_tr: string; name_en: string | null; synonyms: string[] }>(
      `SELECT id, name_ar, name_tr, name_en, synonyms FROM categories`,
    ),
  ]);
  return { brands: b.rows, categories: c.rows };
}

function selectSql(f: GeoFilter, firstParam: number) {
  const hasPoint = f.lat != null && f.lng != null;
  const nameCol = { ar: "name_ar", tr: "name_tr", en: "name_en" }[f.lang];
  const point = `ST_SetSRID(ST_MakePoint($${firstParam}, $${firstParam + 1}), 4326)`;
  return {
    params: hasPoint ? [f.lng, f.lat] : [],
    cols: `b.id, b.name, b.address, ST_X(b.geom) lng, ST_Y(b.geom) lat,
           b.phone, b.whatsapp, r.slug brand_slug,
           coalesce(r.${nameCol}, r.name_tr) brand_name,
           r.verified_at IS NOT NULL verified,
           EXISTS (SELECT 1 FROM opening_hours h WHERE h.branch_id = b.id) has_hours,
           b.source = 'osm' from_osm, r.kind = 'public' is_public,
           is_open_at(b.id, ${LOCAL_NOW}) open_now,
           minutes_to_close(b.id, ${LOCAL_NOW}) minutes_to_close,
           (SELECT o.title FROM offers o
             WHERE o.brand_id = r.id AND now() >= o.starts_at AND now() < o.ends_at
               AND (o.branch_ids IS NULL OR b.id = ANY(o.branch_ids))
             ORDER BY o.ends_at LIMIT 1) offer,
           ${hasPoint ? `round(ST_Distance(b.geom::geography, ${point}::geography))` : "NULL"}::float distance_m,
           ${hasPoint ? `b.geom <-> ${point}` : "0"} AS knn`,
  };
}

const strip = (rows: (BranchHit & { knn?: unknown })[]) =>
  rows.map((r) => { const { knn, ...rest } = r; void knn; return rest as BranchHit; });

/** Live fields (open now, distance) for branches already ranked by Meilisearch. Order is not kept. */
export async function findBranchesByIds(ids: string[], f: GeoFilter): Promise<BranchHit[]> {
  const sel = selectSql(f, 2);
  const { rows } = await db.query(
    `SELECT * FROM (SELECT ${sel.cols}
       FROM branches b JOIN brands r ON r.id = b.brand_id
       WHERE b.status = 'active' AND NOT r.blocked AND b.id = ANY($1::uuid[])) s
     ${f.openNow ? "WHERE open_now" : ""}`,
    [ids, ...sel.params],
  );
  return strip(rows);
}

/** Fallback search: branches of matched brands or categories, nearest first. */
export async function findBranchesByBrandsOrCategories(
  brandIds: string[], categoryIds: number[], f: GeoFilter,
): Promise<BranchHit[]> {
  const sel = selectSql(f, 3);
  const { rows } = await db.query(
    `SELECT * FROM (SELECT ${sel.cols}
       FROM branches b JOIN brands r ON r.id = b.brand_id
       WHERE b.status = 'active' AND NOT r.blocked
         AND (r.id = ANY($1::uuid[]) OR r.category_id = ANY($2::int[]))) s
     ${f.openNow ? "WHERE open_now" : ""}
     ORDER BY knn, brand_name LIMIT 200`,
    [brandIds, categoryIds, ...sel.params],
  );
  return strip(rows);
}
