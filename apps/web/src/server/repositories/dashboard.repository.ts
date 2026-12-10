import "server-only";
import { db } from "@/lib/db";
import type { ManagedBranch, SessionUser } from "@/types/auth";

const COLS = `b.id, b.brand_id, coalesce(r.name_ar, r.name_tr) brand_name, b.name, b.address,
              b.phone, b.whatsapp, b.status, b.updated_at`;

/** Branches the user may manage; the filter mirrors permissions.canEditBranch in SQL. */
export async function findManagedBranches(user: SessionUser, page: number, limit: number) {
  const where = user.is_admin ? "TRUE" : `EXISTS (
      SELECT 1 FROM memberships m WHERE m.user_id = $3 AND m.brand_id = b.brand_id
        AND (m.role = 'owner' OR b.id = ANY(m.branch_ids)))`;
  const params: unknown[] = [limit, (page - 1) * limit, ...(user.is_admin ? [] : [user.id])];
  const { rows } = await db.query<ManagedBranch & { total: string }>(
    `SELECT ${COLS}, count(*) OVER() total
     FROM branches b JOIN brands r ON r.id = b.brand_id
     WHERE ${where}
     ORDER BY brand_name, b.name LIMIT $1 OFFSET $2`,
    params,
  );
  return { items: rows.map((r) => { const { total, ...rest } = r; void total; return rest as ManagedBranch; }), total: Number(rows[0]?.total ?? 0) };
}

export async function findBranchById(id: string) {
  const { rows } = await db.query<ManagedBranch>(
    `SELECT ${COLS} FROM branches b JOIN brands r ON r.id = b.brand_id WHERE b.id = $1`, [id],
  );
  return rows[0] ?? null;
}

export async function findBranchesByIds(ids: string[]) {
  const { rows } = await db.query<ManagedBranch>(
    `SELECT ${COLS} FROM branches b JOIN brands r ON r.id = b.brand_id WHERE b.id = ANY($1::uuid[])`, [ids],
  );
  return rows;
}

/**
 * Same columns on many branches, all or nothing. One audit row per branch (action 'bulk_update')
 * so each branch's history reads the same as a single edit.
 */
export async function bulkUpdateBranchesWithAudit(
  actorId: string, before: ManagedBranch[], changes: Record<string, string | null>,
): Promise<ManagedBranch[]> {
  const cols = Object.keys(changes); // already whitelisted by the service
  const ids = before.map((b) => b.id);
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      `UPDATE branches SET ${cols.map((c, i) => `${c} = $${i + 2}`).join(", ")}, updated_at = now() WHERE id = ANY($1::uuid[])`,
      [ids, ...cols.map((c) => changes[c])],
    );
    const { rows } = await client.query<ManagedBranch>(
      `SELECT ${COLS} FROM branches b JOIN brands r ON r.id = b.brand_id WHERE b.id = ANY($1::uuid[])`, [ids],
    );
    const after = new Map(rows.map((x) => [x.id, x]));
    await client.query(
      `INSERT INTO audit_log (actor, action, entity, before, after)
       SELECT $1, 'bulk_update', 'branch:' || x.id, x.b, x.a
       FROM jsonb_to_recordset($2::jsonb) AS x(id text, b jsonb, a jsonb)`,
      [actorId, JSON.stringify(before.map((b) => ({ id: b.id, b, a: after.get(b.id) })))],
    );
    await client.query("COMMIT");
    return rows;
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}

/** Updates only the given columns and writes the audit row in the same transaction. */
export async function updateBranchWithAudit(
  actorId: string, before: ManagedBranch, changes: Record<string, string | null>,
): Promise<ManagedBranch> {
  const cols = Object.keys(changes); // already whitelisted by the service
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      `UPDATE branches SET ${cols.map((c, i) => `${c} = $${i + 2}`).join(", ")}, updated_at = now() WHERE id = $1`,
      [before.id, ...cols.map((c) => changes[c])],
    );
    const { rows } = await client.query<ManagedBranch>(
      `SELECT ${COLS} FROM branches b JOIN brands r ON r.id = b.brand_id WHERE b.id = $1`, [before.id],
    );
    await client.query(
      `INSERT INTO audit_log (actor, action, entity, before, after) VALUES ($1, 'update', $2, $3, $4)`,
      [actorId, `branch:${before.id}`, JSON.stringify(before), JSON.stringify(rows[0])],
    );
    await client.query("COMMIT");
    return rows[0];
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}
