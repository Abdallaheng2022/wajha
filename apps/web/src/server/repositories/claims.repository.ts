import "server-only";
import { db } from "@/lib/db";
import type { BrandClaim, ClaimInput, ClaimStatus } from "@/types/claim";

const BRANCH_COUNT = `(SELECT count(*)::int FROM branches x WHERE x.brand_id = r.id AND x.status = 'active')`;

export async function findBrandForClaim(slug: string) {
  const { rows } = await db.query<{ id: string; slug: string; name: string; name_tr: string; branches: number; verified: boolean; blocked: boolean }>(
    `SELECT r.id, r.slug, coalesce(r.name_ar, r.name_tr) name, r.name_tr, ${BRANCH_COUNT} branches,
            r.verified_at IS NOT NULL verified, r.blocked
     FROM brands r WHERE r.slug = $1 AND r.kind = 'brand'`, // public collections are not claimable
    [slug],
  );
  return rows[0] ?? null;
}

/** Returns false when this person already has an open request for this brand. */
export async function insertClaim(brandId: string, c: Omit<ClaimInput, "brand_slug">): Promise<boolean> {
  const { rowCount } = await db.query(
    `INSERT INTO brand_claims (brand_id, name, email, phone, job_title, message)
     VALUES ($1, $2, lower($3), $4, $5, $6)
     ON CONFLICT (brand_id, lower(email)) WHERE status = 'pending' DO NOTHING`,
    [brandId, c.name, c.email, c.phone, c.job_title, c.message],
  );
  return rowCount === 1;
}

export async function findClaims(status: ClaimStatus, page: number, limit: number) {
  const { rows } = await db.query<BrandClaim & { total: number }>(
    `SELECT c.id, c.brand_id, coalesce(r.name_ar, r.name_tr) brand_name, r.verified_at IS NOT NULL brand_verified,
            ${BRANCH_COUNT} branches, c.name, c.email, c.phone, c.job_title, c.message, c.status,
            c.created_at, c.reviewed_at, count(*) OVER ()::int total
     FROM brand_claims c JOIN brands r ON r.id = c.brand_id
     WHERE c.status = $1
     ORDER BY c.created_at ${status === "pending" ? "ASC" : "DESC"}
     LIMIT $2 OFFSET $3`,
    [status, limit, (page - 1) * limit],
  );
  return { items: rows.map(({ total, ...r }) => { void total; return r; }), total: rows[0]?.total ?? 0 };
}

/**
 * Approves a pending claim: verifies the brand (so the OSM import stops touching it) and
 * stores the setup token hash. Returns null if the claim is not pending or the brand is taken.
 */
export async function approveClaim(actor: string, id: string, tokenHash: Buffer, expires: Date) {
  const c = await db.connect();
  try {
    await c.query("BEGIN");
    const { rows } = await c.query<{
      brand_id: string; verified: boolean; blocked: boolean; email: string; name: string; brand_name: string;
    }>(
      `SELECT c.brand_id, c.email, c.name, coalesce(r.name_ar, r.name_tr) brand_name, r.verified_at IS NOT NULL verified, r.blocked
       FROM brand_claims c JOIN brands r ON r.id = c.brand_id
       WHERE c.id = $1 AND c.status = 'pending' FOR UPDATE OF c, r`,
      [id],
    );
    const row = rows[0];
    if (!row || row.verified || row.blocked) { await c.query("ROLLBACK"); return null; }
    await c.query(
      `UPDATE brand_claims SET status = 'approved', reviewed_by = $2, reviewed_at = now(),
              setup_token_hash = $3, setup_expires_at = $4 WHERE id = $1`,
      [id, actor, tokenHash, expires],
    );
    await c.query(`UPDATE brands SET verified_at = now() WHERE id = $1`, [row.brand_id]);
    // Other open requests for the same brand can no longer succeed.
    await c.query(
      `UPDATE brand_claims SET status = 'rejected', reviewed_by = $2, reviewed_at = now()
       WHERE brand_id = $1 AND status = 'pending'`,
      [row.brand_id, actor],
    );
    await c.query(
      `INSERT INTO audit_log (actor, action, entity, after) VALUES ($1, 'claim:approve', $2, $3)`,
      [actor, `brand:${row.brand_id}`, JSON.stringify({ claim: id })],
    );
    await c.query("COMMIT");
    return { brand_id: row.brand_id, email: row.email, name: row.name, brand_name: row.brand_name };
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
  }
}

export async function rejectClaim(actor: string, id: string): Promise<boolean> {
  const c = await db.connect();
  try {
    await c.query("BEGIN");
    const { rows } = await c.query<{ brand_id: string }>(
      `UPDATE brand_claims SET status = 'rejected', reviewed_by = $2, reviewed_at = now()
       WHERE id = $1 AND status = 'pending' RETURNING brand_id`,
      [id, actor],
    );
    if (rows[0])
      await c.query(`INSERT INTO audit_log (actor, action, entity, after) VALUES ($1, 'claim:reject', $2, $3)`,
        [actor, `brand:${rows[0].brand_id}`, JSON.stringify({ claim: id })]);
    await c.query("COMMIT");
    return !!rows[0];
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
  }
}

/** A usable (approved, unexpired, unused) setup link. */
export async function findSetup(tokenHash: Buffer) {
  const { rows } = await db.query<{ id: string; brand_id: string; email: string; brand_name: string; user_id: string | null }>(
    `SELECT c.id, c.brand_id, c.email, coalesce(r.name_ar, r.name_tr) brand_name, u.id user_id
     FROM brand_claims c JOIN brands r ON r.id = c.brand_id
     LEFT JOIN users u ON u.email = c.email
     WHERE c.setup_token_hash = $1 AND c.status = 'approved'
       AND c.setup_used_at IS NULL AND c.setup_expires_at > now()`,
    [tokenHash],
  );
  return rows[0] ?? null;
}

/**
 * Uses the link once: creates the account if needed (passwordHash given) and makes it the
 * brand's owner. Returns the user id, or null if the link was used meanwhile.
 */
export async function completeSetup(tokenHash: Buffer, passwordHash: string | null) {
  const c = await db.connect();
  try {
    await c.query("BEGIN");
    const { rows } = await c.query<{ id: string; brand_id: string; email: string }>(
      `UPDATE brand_claims SET setup_used_at = now()
       WHERE setup_token_hash = $1 AND status = 'approved' AND setup_used_at IS NULL AND setup_expires_at > now()
       RETURNING id, brand_id, email`,
      [tokenHash],
    );
    const claim = rows[0];
    if (!claim) { await c.query("ROLLBACK"); return null; }
    let userId = (await c.query<{ id: string }>(`SELECT id FROM users WHERE email = $1`, [claim.email])).rows[0]?.id;
    if (!userId) {
      if (!passwordHash) { await c.query("ROLLBACK"); return null; }
      userId = (await c.query<{ id: string }>(
        `INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id`, [claim.email, passwordHash],
      )).rows[0].id;
    }
    await c.query(
      `INSERT INTO memberships (user_id, brand_id, role, branch_ids) VALUES ($1, $2, 'owner', NULL)
       ON CONFLICT (user_id, brand_id) DO UPDATE SET role = 'owner', branch_ids = NULL`,
      [userId, claim.brand_id],
    );
    await c.query(`INSERT INTO audit_log (actor, action, entity, after) VALUES ($1, 'claim:setup', $2, $3)`,
      [userId, `brand:${claim.brand_id}`, JSON.stringify({ claim: claim.id })]);
    await c.query("COMMIT");
    return userId;
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
  }
}
