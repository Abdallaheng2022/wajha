import { findBranchDetails } from "@/server/repositories/branches.repository";
import { insertBranchEvent } from "@/server/repositories/events.repository";
import { HttpError } from "@/lib/http";
import type { EventType } from "@/types/branch";

export async function getBranch(id: string) {
  const branch = await findBranchDetails(id);
  if (!branch) throw new HttpError(404, "not_found", "الفرع غير موجود");
  return branch;
}

export async function recordEvent(type: EventType, branchId: string) {
  if (!(await insertBranchEvent(type, branchId)))
    throw new HttpError(404, "not_found", "الفرع غير موجود");
}
