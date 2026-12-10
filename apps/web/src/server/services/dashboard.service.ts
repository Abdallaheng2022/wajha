import "server-only";
import { HttpError } from "@/lib/http";
import { bumpCacheVersion } from "@/lib/cache";
import { enqueueMeiliSync } from "@/server/jobs/meili-sync";
import { bulkEditProblem, canEditBranch, editableFields } from "@/server/auth/permissions";
import {
  bulkUpdateBranchesWithAudit, findBranchById, findBranchesByIds, findManagedBranches, updateBranchWithAudit,
} from "@/server/repositories/dashboard.repository";
import type { SessionUser } from "@/types/auth";

export const listManagedBranches = (user: SessionUser, page: number, limit: number) =>
  findManagedBranches(user, page, limit);

export async function updateBranch(user: SessionUser, id: string, input: Record<string, string | null | undefined>) {
  const branch = await findBranchById(id);
  // 404 (not 403) when the user has no access, so other brands' branch ids are not revealed.
  if (!branch || !canEditBranch(user, branch)) throw new HttpError(404, "not_found", "الفرع غير موجود");

  const allowed = editableFields(user, branch.brand_id);
  const changes = Object.fromEntries(Object.entries(input).filter(([, v]) => v !== undefined)) as Record<string, string | null>;
  const forbidden = Object.keys(changes).filter((k) => !allowed.includes(k));
  if (forbidden.length) throw new HttpError(403, "forbidden", "لا تملك صلاحية تعديل هذه الحقول", { fields: forbidden });
  if (!Object.keys(changes).length) throw new HttpError(400, "invalid_input", "لا توجد تغييرات");

  const updated = await updateBranchWithAudit(user.id, branch, changes);
  // Search is updated in the background; a failure here must not undo a saved edit.
  await bumpCacheVersion("search");
  enqueueMeiliSync([id]).catch((e) => console.warn("meili sync failed:", (e as Error).message));
  return updated;
}

/** Same change on many branches: either every branch is saved or none is. */
export async function bulkUpdateBranches(
  user: SessionUser, ids: string[], input: Record<string, string | null | undefined>,
) {
  const changes = Object.fromEntries(Object.entries(input).filter(([, v]) => v !== undefined)) as Record<string, string | null>;
  if (!Object.keys(changes).length) throw new HttpError(400, "invalid_input", "لا توجد تغييرات");
  const unique = [...new Set(ids)];
  const branches = await findBranchesByIds(unique);
  if (branches.length !== unique.length) throw new HttpError(404, "not_found", "بعض الفروع غير موجودة");
  const problem = bulkEditProblem(user, branches, Object.keys(changes));
  if (problem?.kind === "not_found") throw new HttpError(404, "not_found", "بعض الفروع غير موجودة");
  if (problem) throw new HttpError(403, "forbidden", "لا تملك صلاحية تعديل هذه الحقول", { fields: problem.fields });

  const updated = await bulkUpdateBranchesWithAudit(user.id, branches, changes);
  await bumpCacheVersion("search");
  enqueueMeiliSync(unique).catch((e) => console.warn("meili sync failed:", (e as Error).message));
  return updated;
}
