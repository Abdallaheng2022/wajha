import type { SessionUser } from "../../types/auth.ts";

// Pure authorization rules (no I/O) so they are easy to unit-test.
//  - admin: everything
//  - owner: every branch of brands they own
//  - branch_manager: only the branches listed in branch_ids (null = none)

export function canEditBranch(user: SessionUser, branch: { id: string; brand_id: string }): boolean {
  if (user.is_admin) return true;
  const m = user.memberships.find((x) => x.brand_id === branch.brand_id);
  if (!m) return false;
  if (m.role === "owner") return true;
  return m.branch_ids?.includes(branch.id) ?? false;
}

/** Fields each role may change. Managers cannot hide/close a branch; that is an owner decision. */
export function editableFields(user: SessionUser, brandId: string): readonly string[] {
  const base = ["name", "address", "phone", "whatsapp"] as const;
  if (user.is_admin) return [...base, "status"];
  const m = user.memberships.find((x) => x.brand_id === brandId);
  return m?.role === "owner" ? [...base, "status"] : base;
}

/**
 * Bulk edit: every branch must be editable and every field allowed on its brand.
 * Returns what blocks the edit (unknown/forbidden ids → 404; disallowed fields → 403), or null.
 */
export function bulkEditProblem(
  user: SessionUser, branches: { id: string; brand_id: string }[], fields: string[],
): { kind: "not_found" } | { kind: "forbidden"; fields: string[] } | null {
  if (branches.some((b) => !canEditBranch(user, b))) return { kind: "not_found" };
  const bad = new Set<string>();
  for (const b of branches) {
    const allowed = editableFields(user, b.brand_id);
    for (const f of fields) if (!allowed.includes(f)) bad.add(f);
  }
  return bad.size ? { kind: "forbidden", fields: [...bad] } : null;
}

/** Adding new branches (e.g. Excel import) is an owner decision; managers may only update theirs. */
export function canCreateBranch(user: SessionUser, brandId: string): boolean {
  return user.is_admin || user.memberships.some((m) => m.brand_id === brandId && m.role === "owner");
}

/** Offers are a brand-wide marketing decision: owners and admins only. */
export function canManageOffers(user: SessionUser, brandId: string): boolean {
  return canCreateBranch(user, brandId);
}

/** Brand claims are checked by hand (phone call, company email): platform admins only. */
export function canReviewClaims(user: SessionUser): boolean {
  return user.is_admin;
}

/** A brand can be claimed while nobody verified it, and never if we do not list it. */
export function canBeClaimed(brand: { verified: boolean; blocked: boolean }): boolean {
  return !brand.verified && !brand.blocked;
}
