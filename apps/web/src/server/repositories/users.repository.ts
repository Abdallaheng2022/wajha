import "server-only";
import { db } from "@/lib/db";
import type { SessionUser } from "@/types/auth";

const USER_COLS = `u.id, u.email, u.is_admin,
  coalesce((SELECT json_agg(json_build_object('brand_id', m.brand_id, 'role', m.role, 'branch_ids', m.branch_ids))
            FROM memberships m WHERE m.user_id = u.id), '[]') memberships`;

export async function findUserForLogin(email: string) {
  const { rows } = await db.query<{ id: string; password_hash: string }>(
    `SELECT id, password_hash FROM users WHERE email = lower($1)`, [email],
  );
  return rows[0] ?? null;
}



export async function insertSession(tokenHash: Buffer, userId: string, expiresAt: Date) {
  await db.query(`INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)`, [tokenHash, userId, expiresAt]);
  // Opportunistic cleanup keeps the table small without a cron job.
  db.query(`DELETE FROM sessions WHERE expires_at < now()`).catch(() => {});
}

export async function findSessionUser(tokenHash: Buffer): Promise<SessionUser | null> {
  const { rows } = await db.query<SessionUser>(
    `SELECT ${USER_COLS} FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [tokenHash],
  );
  return rows[0] ?? null;
}

export async function deleteSession(tokenHash: Buffer) {
  await db.query(`DELETE FROM sessions WHERE token_hash = $1`, [tokenHash]);
}
