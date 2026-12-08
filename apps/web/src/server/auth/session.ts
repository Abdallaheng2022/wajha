import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { env } from "@/lib/env";
import { HttpError } from "@/lib/http";
import { deleteSession, findSessionUser, insertSession } from "@/server/repositories/users.repository";
import type { SessionUser } from "@/types/auth";

export const SESSION_COOKIE = "wajha_session";
const TTL_MS = 7 * 24 * 3600_000;

const hashToken = (t: string) => createHash("sha256").update(t).digest();

export async function startSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + TTL_MS);
  await insertSession(hashToken(token), userId, expires);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,                              // not readable from JS (XSS)
    sameSite: "lax",                             // not sent on cross-site POSTs (CSRF)
    secure: env.NODE_ENV === "production",
    path: "/",
    expires,
  });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await deleteSession(hashToken(token));
  jar.delete(SESSION_COOKIE);
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return token ? findSessionUser(hashToken(token)) : null;
}

/** Data Access Layer entry point: every protected handler starts here. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new HttpError(401, "unauthorized", "يجب تسجيل الدخول");
  return user;
}
