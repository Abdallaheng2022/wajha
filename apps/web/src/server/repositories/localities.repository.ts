import { db } from "@/lib/db";
import type { Locality } from "@/types/locality";

export type LocalityRow = Omit<Locality, "id"> & { keys: string };

/**
 * `key`: normalized, spaces removed; matched as a substring first, then fuzzily (trigram).
 * `skeleton`: Arabic consonant skeleton, matched as a whole "~token" (spelling variants).
 */
export async function findLocalities(key: string, skeleton: string | null, limit: number): Promise<Locality[]> {
  const { rows } = await db.query<Locality>(
    `SELECT id, name, name_ar, kind, district, lat, lng
     FROM localities
     WHERE keys LIKE '%' || $1 || '%' OR keys LIKE '% ~' || $3 || ' %' OR $1 <% keys
     ORDER BY (keys LIKE '%' || $1 || '%') DESC, (keys LIKE '% ~' || $3 || ' %') DESC, word_similarity($1, keys) DESC,
              array_position(ARRAY['county','locality','macrohood','neighborhood','microhood'], kind), length(name)
     LIMIT $2`,
    [key, limit, skeleton],
  );
  return rows;
}

/** Replaces the whole table in one transaction (the source file is a full snapshot). */
export async function replaceLocalities(items: LocalityRow[]): Promise<number> {
  const c = await db.connect();
  try {
    await c.query("BEGIN");
    await c.query("TRUNCATE localities RESTART IDENTITY");
    await c.query(
      `INSERT INTO localities (name, name_ar, kind, district, lat, lng, keys)
       SELECT * FROM jsonb_to_recordset($1::jsonb)
         AS x(name text, name_ar text, kind text, district text, lat float8, lng float8, keys text)`,
      [JSON.stringify(items)],
    );
    await c.query("COMMIT");
    return items.length;
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
  }
}
