import "server-only";
import { db } from "@/lib/db";
import type { HoursRow } from "@/types/hours";

const SELECT = `SELECT weekday, to_char(special_date, 'YYYY-MM-DD') special_date,
                       to_char(open, 'HH24:MI') open, to_char(close, 'HH24:MI') close, is_closed
                FROM opening_hours WHERE branch_id = $1`;

/** Past special dates are history, not part of the editable schedule. */
export async function findBranchHours(branchId: string): Promise<HoursRow[]> {
  const { rows } = await db.query<HoursRow>(
    `${SELECT} AND (special_date IS NULL OR special_date >= (now() AT TIME ZONE 'Europe/Istanbul')::date)`, [branchId],
  );
  return rows;
}

/** Replaces the hours of every given branch with the same rows, auditing each, in one transaction. */
export async function replaceHours(actorId: string, branchIds: string[], rows: HoursRow[]) {
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    for (const id of branchIds) {
      const before = (await client.query<HoursRow>(SELECT, [id])).rows;
      await client.query(`DELETE FROM opening_hours WHERE branch_id = $1`, [id]);
      if (rows.length) {
        await client.query(
          `INSERT INTO opening_hours (branch_id, weekday, special_date, open, close, is_closed)
           SELECT $1, x.weekday, x.special_date, x.open, x.close, x.is_closed
           FROM jsonb_to_recordset($2::jsonb) x(weekday smallint, special_date date, open time, close time, is_closed boolean)`,
          [id, JSON.stringify(rows)],
        );
      }
      await client.query(`UPDATE branches SET updated_at = now() WHERE id = $1`, [id]);
      await client.query(
        `INSERT INTO audit_log (actor, action, entity, before, after) VALUES ($1, 'update_hours', $2, $3, $4)`,
        [actorId, `branch:${id}`, JSON.stringify(before), JSON.stringify(rows)],
      );
    }
    await client.query("COMMIT");
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}
