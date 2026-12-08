import "server-only";
import { HttpError } from "@/lib/http";
import { rowsToSchedule, scheduleToRows, validateSchedule } from "@/lib/schedule";
import { canEditBranch } from "@/server/auth/permissions";
import { findBranchById } from "@/server/repositories/dashboard.repository";
import { findBranchHours, replaceHours } from "@/server/repositories/hours.repository";
import type { SessionUser } from "@/types/auth";
import type { Schedule } from "@/types/hours";

const notFound = () => new HttpError(404, "not_found", "الفرع غير موجود");

async function assertEditable(user: SessionUser, id: string) {
  const b = await findBranchById(id);
  if (!b || !canEditBranch(user, b)) throw notFound();
  return b;
}

export async function getHours(user: SessionUser, id: string): Promise<Schedule> {
  await assertEditable(user, id);
  return rowsToSchedule(await findBranchHours(id));
}

/** Saves the schedule on `id` and, optionally, copies it to other branches the user can edit. */
export async function saveHours(user: SessionUser, id: string, schedule: Schedule, applyTo: string[] = []) {
  const errors = validateSchedule(schedule);
  if (errors.length) throw new HttpError(400, "invalid_input", errors[0], { errors });
  const ids = [...new Set([id, ...applyTo])];
  for (const b of ids) await assertEditable(user, b); // one unknown id → 404, nothing saved
  await replaceHours(user.id, ids, scheduleToRows(schedule));
  // Hours are live fields read from Postgres on every search (not in Meilisearch or the cache): nothing to sync.
  return { schedule: rowsToSchedule(await findBranchHours(id)), updated: ids.length };
}
