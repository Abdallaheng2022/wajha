import { db } from "@/lib/db";
import type { EventType } from "@/types/branch";

// Anonymous events only (KVKK): no IP, no user id, no exact coordinates are stored.

/** Returns false when the branch does not exist. */
export async function insertBranchEvent(type: EventType, branchId: string): Promise<boolean> {
  const { rowCount } = await db.query(
    `INSERT INTO events (type, branch_id, mahalle_id)
     SELECT $1, id, mahalle_id FROM branches WHERE id = $2`,
    [type, branchId],
  );
  return (rowCount ?? 0) > 0;
}

/** The point is used only to look up the neighbourhood; it is not stored. */
export async function insertSearchEvent(query: string, lat?: number, lng?: number) {
  await db.query(
    `INSERT INTO events (type, query, mahalle_id)
     VALUES ('search', $1, (SELECT id FROM areas WHERE level='mahalle'
        AND $2::float IS NOT NULL AND ST_Contains(geom, ST_SetSRID(ST_MakePoint($3,$2),4326)) LIMIT 1))`,
    [query, lat ?? null, lng ?? null],
  );
}
