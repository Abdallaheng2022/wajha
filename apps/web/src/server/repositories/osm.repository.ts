import { db } from "@/lib/db";
import type { OsmBrand } from "@/server/osm/osm-map";

export type OsmImportResult = {
  brandsCreated: number;
  brandsUpdated: number;
  brandsSkipped: string[];     // claimed by the brand or entered by hand: never touched
  branchesUpserted: number;
  branchesHidden: number;      // no longer in OSM
};

type Existing = { id: string; source: string; claimed: boolean };

/**
 * Applies a full OSM snapshot in one transaction.
 * Brands that are verified (claimed) or entered by hand are left alone, with all their branches.
 */
export async function applyOsmImport(brands: OsmBrand[]): Promise<OsmImportResult> {
  const c = await db.connect();
  const res: OsmImportResult = { brandsCreated: 0, brandsUpdated: 0, brandsSkipped: [], branchesUpserted: 0, branchesHidden: 0 };
  try {
    await c.query("BEGIN");
    const cats = new Map((await c.query<{ id: number; slug: string }>(`SELECT id, slug FROM categories`))
      .rows.map((r) => [r.slug, r.id]));
    const seen: string[] = [];

    for (const b of brands) {
      const found = (await c.query<Existing>(
        `SELECT id, source, verified_at IS NOT NULL OR blocked claimed FROM brands
         WHERE ($1::text IS NOT NULL AND wikidata = $1) OR slug = $2
         ORDER BY (wikidata = $1) DESC NULLS LAST LIMIT 1`,
        [b.wikidata, b.slug],
      )).rows[0];
      if (found && (found.claimed || found.source !== "osm")) { res.brandsSkipped.push(b.name_tr); continue; }

      const catId = cats.get(b.category) ?? null;
      let brandId: string;
      if (found) {
        // Keep names an admin may have added (Arabic names are rare in OSM).
        await c.query(
          `UPDATE brands SET name_tr = $2, name_ar = coalesce(name_ar, $3), name_en = coalesce(name_en, $4),
                  category_id = coalesce(category_id, $5), wikidata = coalesce(wikidata, $6)
           WHERE id = $1`,
          [found.id, b.name_tr, b.name_ar, b.name_en, catId, b.wikidata],
        );
        brandId = found.id;
        res.brandsUpdated++;
      } else {
        brandId = (await c.query<{ id: string }>(
          `INSERT INTO brands (slug, name_tr, name_ar, name_en, category_id, wikidata, source, kind)
           VALUES ($1, $2, $3, $4, $5, $6, 'osm', $7) RETURNING id`,
          [b.slug, b.name_tr, b.name_ar, b.name_en, catId, b.wikidata, b.kind ?? "brand"],
        )).rows[0].id;
        res.brandsCreated++;
      }

      const up = await c.query(
        `INSERT INTO branches (brand_id, name, address, phone, geom, source, osm_ref, status, updated_at)
         SELECT $1, x.name, x.address, x.phone, ST_SetSRID(ST_MakePoint(x.lng, x.lat), 4326), 'osm', x.ref, 'active', now()
         FROM jsonb_to_recordset($2::jsonb) x(ref text, name text, address text, phone text, lat float8, lng float8)
         ON CONFLICT (osm_ref) DO UPDATE SET
           brand_id = EXCLUDED.brand_id, name = EXCLUDED.name, address = EXCLUDED.address,
           phone = EXCLUDED.phone, geom = EXCLUDED.geom, status = 'active', updated_at = now()
         WHERE branches.source = 'osm'
           AND (SELECT verified_at FROM brands WHERE id = branches.brand_id) IS NULL`,
        [brandId, JSON.stringify(b.branches)],
      );
      res.branchesUpserted += up.rowCount ?? 0;
      seen.push(...b.branches.map((x) => x.ref));
    }

    const hidden = await c.query(
      `UPDATE branches b SET status = 'hidden', updated_at = now()
       FROM brands r
       WHERE r.id = b.brand_id AND r.verified_at IS NULL AND r.source = 'osm'
         AND b.source = 'osm' AND b.status = 'active' AND NOT (b.osm_ref = ANY($1::text[]))
         -- a snapshot without a public type (old --file) must not hide all its places
         AND (r.kind = 'brand' OR r.slug = ANY($2::text[]))`,
      [seen, brands.filter((b) => b.kind === "public").map((b) => b.slug)],
    );
    res.branchesHidden = hidden.rowCount ?? 0;

    await c.query(
      `INSERT INTO audit_log (actor, action, entity, after) VALUES (NULL, 'osm:import', 'osm', $1)`,
      [JSON.stringify({ ...res, brandsSkipped: res.brandsSkipped.length })],
    );
    await c.query("COMMIT");
    return res;
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
  }
}
