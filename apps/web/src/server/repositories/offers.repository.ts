import "server-only";
import type { PoolClient } from "pg";
import { db } from "@/lib/db";
import type { Offer, OfferInput } from "@/types/offer";

const COLS = `id, brand_id, title, description, starts_at, ends_at, branch_ids,
  CASE WHEN ends_at <= now() THEN 'ended' WHEN starts_at > now() THEN 'scheduled' ELSE 'active' END state`;

/** Active first, then upcoming, then past (most recent first). */
export async function findOffers(brandId: string, page: number, limit: number) {
  const { rows } = await db.query<Offer & { total: string }>(
    `SELECT ${COLS}, count(*) OVER() total FROM offers WHERE brand_id = $1
     ORDER BY CASE WHEN ends_at <= now() THEN 2 WHEN starts_at > now() THEN 1 ELSE 0 END,
              CASE WHEN ends_at > now() THEN ends_at END, ends_at DESC
     LIMIT $2 OFFSET $3`,
    [brandId, limit, (page - 1) * limit],
  );
  return { items: rows.map(({ total, ...o }) => { void total; return o as Offer; }), total: Number(rows[0]?.total ?? 0) };
}

export async function findOfferById(id: string): Promise<Offer | null> {
  const { rows } = await db.query<Offer>(`SELECT ${COLS} FROM offers WHERE id = $1`, [id]);
  return rows[0] ?? null;
}

/** Number of the given ids that are branches of this brand. */
export async function countBrandBranches(brandId: string, ids: string[]) {
  const { rows } = await db.query<{ n: number }>(
    `SELECT count(*)::int n FROM branches WHERE brand_id = $1 AND id = ANY($2::uuid[])`, [brandId, ids],
  );
  return rows[0].n;
}

async function tx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const c = await db.connect();
  try {
    await c.query("BEGIN");
    const r = await fn(c);
    await c.query("COMMIT");
    return r;
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
  }
}
const audit = (c: PoolClient, actor: string, action: string, id: string, before: unknown, after: unknown) =>
  c.query(`INSERT INTO audit_log (actor, action, entity, before, after) VALUES ($1, $2, $3, $4, $5)`,
    [actor, action, `offer:${id}`, before && JSON.stringify(before), after && JSON.stringify(after)]);

const VALUES = (o: OfferInput) => [o.title.trim(), o.description?.trim() || null, o.starts_at, o.ends_at, o.branch_ids];

export const insertOffer = (actor: string, brandId: string, o: OfferInput) => tx(async (c) => {
  const { rows } = await c.query<Offer>(
    `INSERT INTO offers (brand_id, title, description, starts_at, ends_at, branch_ids)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING ${COLS}`, [brandId, ...VALUES(o)],
  );
  await audit(c, actor, "create", rows[0].id, null, rows[0]);
  return rows[0];
});

export const updateOffer = (actor: string, before: Offer, o: OfferInput) => tx(async (c) => {
  const { rows } = await c.query<Offer>(
    `UPDATE offers SET title = $2, description = $3, starts_at = $4, ends_at = $5, branch_ids = $6
     WHERE id = $1 RETURNING ${COLS}`, [before.id, ...VALUES(o)],
  );
  await audit(c, actor, "update", before.id, before, rows[0]);
  return rows[0];
});

export const deleteOffer = (actor: string, before: Offer) => tx(async (c) => {
  await c.query(`DELETE FROM offers WHERE id = $1`, [before.id]);
  await audit(c, actor, "delete", before.id, before, null);
});
