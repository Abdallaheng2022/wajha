import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { HttpError } from "@/lib/http";
import { bumpCacheVersion } from "@/lib/cache";
import { sendMail } from "@/lib/mail";
import { setupEmail } from "@/server/mail/setup-email";
import { canBeClaimed, canReviewClaims } from "@/server/auth/permissions";
import { hashPassword } from "@/server/auth/password";
import { isLocked, recordFailure } from "@/server/auth/rate-limit";
import { startSession } from "@/server/auth/session";
import {
  approveClaim, completeSetup, findBrandForClaim, findClaims, findSetup, insertClaim, rejectClaim,
} from "@/server/repositories/claims.repository";
import type { SessionUser } from "@/types/auth";
import type { ApprovedClaim, ClaimableBrand, ClaimInput, ClaimSetup, ClaimStatus } from "@/types/claim";

const SETUP_TTL_MS = 7 * 24 * 3600_000;
const sha = (s: string) => createHash("sha256").update(s).digest();
const notFound = () => new HttpError(404, "not_found", "العلامة غير موجودة");

export async function getClaimableBrand(slug: string): Promise<ClaimableBrand> {
  const b = await findBrandForClaim(slug);
  if (!b || b.blocked) throw notFound();
  return { slug: b.slug, name: b.name, name_tr: b.name_tr, branches: b.branches, verified: b.verified };
}

/**
 * Public form. Limited per visitor: the key is a hash of the IP, kept only in Valkey/memory
 * for the 15-minute window and never written to the database (KVKK).
 */
export async function submitClaim(input: ClaimInput, ip: string) {
  const who = sha(ip).toString("base64url");
  if (await isLocked(who, "claim")) throw new HttpError(429, "too_many_attempts", "طلبات كثيرة. حاول بعد قليل");
  await recordFailure(who, "claim");

  const b = await findBrandForClaim(input.brand_slug);
  if (!b || b.blocked) throw notFound();
  if (!canBeClaimed(b)) throw new HttpError(409, "already_claimed", "هذه العلامة تديرها جهة مؤكدة بالفعل");
  const { brand_slug, ...claim } = input;
  void brand_slug;
  if (!(await insertClaim(b.id, claim)))
    throw new HttpError(409, "already_requested", "لديك طلب قيد المراجعة لهذه العلامة");
}

function assertReviewer(user: SessionUser) {
  // Not 403: the admin area should not reveal itself.
  if (!canReviewClaims(user)) throw new HttpError(404, "not_found", "غير موجود");
}

export async function listClaims(user: SessionUser, status: ClaimStatus, page: number, limit: number) {
  assertReviewer(user);
  return findClaims(status, page, limit);
}

/** Returns the setup link once; only its hash is stored, so it cannot be shown again. */
export async function approve(user: SessionUser, id: string, origin: string): Promise<ApprovedClaim> {
  assertReviewer(user);
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + SETUP_TTL_MS);
  const r = await approveClaim(user.id, id, sha(token), expires);
  if (!r) throw new HttpError(409, "not_pending", "الطلب ليس قيد المراجعة، أو العلامة مؤكدة بالفعل");
  await bumpCacheVersion("search"); // the verified badge shows in results
  const setup_url = `${origin}/claim/setup?token=${token}`;
  // After commit: a mail failure must not undo the approval; the admin still gets the link.
  const emailed = await sendMail({ to: r.email, ...setupEmail({ name: r.name, brand: r.brand_name, url: setup_url, expires }) });
  return { setup_url, expires_at: expires.toISOString(), emailed };
}

export async function reject(user: SessionUser, id: string) {
  assertReviewer(user);
  if (!(await rejectClaim(user.id, id))) throw new HttpError(409, "not_pending", "الطلب ليس قيد المراجعة");
}

const badLink = () => new HttpError(404, "invalid_link", "الرابط غير صالح أو انتهت صلاحيته أو استُعمل من قبل");

export async function getSetup(token: string): Promise<ClaimSetup> {
  const s = await findSetup(sha(token));
  if (!s) throw badLink();
  return { email: s.email, brand_name: s.brand_name, account_exists: !!s.user_id };
}

/**
 * New account: sets the password and signs in. Existing account: the password is NOT changed
 * (the link must not be a way to take over an account); the owner signs in as usual.
 */
export async function finishSetup(token: string, password: string | null): Promise<{ signed_in: boolean }> {
  const s = await findSetup(sha(token));
  if (!s) throw badLink();
  if (!s.user_id && !password) throw new HttpError(400, "invalid_input", "اختر كلمة مرور");
  const userId = await completeSetup(sha(token), s.user_id ? null : await hashPassword(password!));
  if (!userId) throw badLink();
  if (s.user_id) return { signed_in: false };
  await startSession(userId);
  return { signed_in: true };
}
