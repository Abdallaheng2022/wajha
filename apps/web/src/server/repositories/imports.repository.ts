import "server-only";
import { db } from "@/lib/db";
import type { Existing } from "@/server/imports/branch-import";
import type { ImportValues } from "@/types/import";
import type { SessionUser } from "@/types/auth";

/** Brands the user has any role in (admins: all). */
export async function findUserBrands(user: SessionUser) {
  const { rows } = await db.query<{ id: string; name: string }>(
    `SELECT r.id, coalesce(r.name_ar, r.name_tr) name FROM brands r
     WHERE $1 OR r.id IN (SELECT brand_id FROM memberships WHERE user_id = $2) ORDER BY name`,
    [user.is_admin, user.id],
  );
  return rows;
}

export async function findBrandBranches(brandId: string): Promise<Existing[]> {
  const { rows } = await db.query<Existing>(
    `SELECT id, name, address, phone, whatsapp, status, ST_Y(geom) lat, ST_X(geom) lng
     FROM branches WHERE brand_id = $1 ORDER BY name`, [brandId],
  );
  return rows;
}

const SET_COLS = ["name", "address", "phone", "whatsapp", "status"] as const;

/** All-or-nothing: every insert/update and its audit row share one transaction. Returns touched ids. */
export async function applyImport(
  actorId: string, brandId: string,
  creates: ImportValues[], updates: { before: Existing; changes: ImportValues }[],
): Promise<string[]> {
  const client = await db.connect();
  const ids: string[] = [];
  const audit = (action: string, id: string, before: unknown, after: unknown) => client.query(
    `INSERT INTO audit_log (actor, action, entity, before, after) VALUES ($1, $2, $3, $4, $5)`,
    [actorId, action, `branch:${id}`, before && JSON.stringify(before), JSON.stringify(after)],
  );
  try {
    await client.query("BEGIN");
    for (const v of creates) {
      const { rows } = await client.query<{ id: string }>(
        `INSERT INTO branches (brand_id, name, address, phone, whatsapp, status, geom)
         VALUES ($1, $2, $3, $4, $5, coalesce($6, 'active'), ST_SetSRID(ST_MakePoint($8, $7), 4326)) RETURNING id`,
        [brandId, v.name ?? null, v.address ?? null, v.phone ?? null, v.whatsapp ?? null, v.status ?? null, v.lat, v.lng],
      );
      ids.push(rows[0].id);
      await audit("import:create", rows[0].id, null, v);
    }
    for (const { before, changes } of updates) {
      const cols = SET_COLS.filter((c) => c in changes);
      const sets = cols.map((c, i) => `${c} = $${i + 2}`);
      const params: unknown[] = [before.id, ...cols.map((c) => changes[c])];
      if (changes.lat !== undefined) {
        sets.push(`geom = ST_SetSRID(ST_MakePoint($${params.length + 2}, $${params.length + 1}), 4326)`);
        params.push(changes.lat, changes.lng);
      }
      await client.query(`UPDATE branches SET ${sets.join(", ")}, updated_at = now() WHERE id = $1`, params);
      ids.push(before.id);
      await audit("import:update", before.id, before, changes);
    }
    await client.query("COMMIT");
    return ids;
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}
