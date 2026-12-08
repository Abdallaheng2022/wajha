import "server-only";
import { HttpError } from "@/lib/http";
import { verifyPassword } from "@/server/auth/password";
import { clearFailures, isLocked, recordFailure } from "@/server/auth/rate-limit";
import { startSession } from "@/server/auth/session";
import { findUserForLogin } from "@/server/repositories/users.repository";

export async function login(email: string, password: string) {
  const key = email.toLowerCase();
  const wait = await isLocked(key);
  if (wait) throw new HttpError(429, "too_many_attempts", `محاولات كثيرة. حاول بعد ${Math.ceil(wait / 60)} دقيقة`);

  const user = await findUserForLogin(key);
  if (!(await verifyPassword(user?.password_hash ?? null, password)) || !user) {
    await recordFailure(key);
    // Same message for wrong email and wrong password.
    throw new HttpError(401, "invalid_credentials", "البريد أو كلمة المرور غير صحيحة");
  }
  await clearFailures(key);
  await startSession(user.id);
}
