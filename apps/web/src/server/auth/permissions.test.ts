import { test } from "node:test";
import assert from "node:assert/strict";
import { canEditBranch, editableFields, canReviewClaims, canBeClaimed, bulkEditProblem } from "./permissions.ts";
import type { SessionUser } from "../../types/auth.ts";

const BRAND = "brand-a", OTHER = "brand-b";
const b1 = { id: "b1", brand_id: BRAND }, b2 = { id: "b2", brand_id: BRAND }, x = { id: "x", brand_id: OTHER };
const user = (p: Partial<SessionUser>): SessionUser => ({ id: "u", email: "u@x", is_admin: false, memberships: [], ...p });

test("admin can edit any branch and status", () => {
  const u = user({ is_admin: true });
  assert.ok(canEditBranch(u, x));
  assert.ok(editableFields(u, OTHER).includes("status"));
});

test("owner edits only their brand's branches", () => {
  const u = user({ memberships: [{ brand_id: BRAND, role: "owner", branch_ids: null }] });
  assert.ok(canEditBranch(u, b1) && canEditBranch(u, b2));
  assert.equal(canEditBranch(u, x), false);
  assert.ok(editableFields(u, BRAND).includes("status"));
});

test("branch manager edits only listed branches and not status", () => {
  const u = user({ memberships: [{ brand_id: BRAND, role: "branch_manager", branch_ids: ["b1"] }] });
  assert.ok(canEditBranch(u, b1));
  assert.equal(canEditBranch(u, b2), false);
  assert.equal(canEditBranch(u, x), false);
  assert.equal(editableFields(u, BRAND).includes("status"), false);
});

test("branch manager with null branch_ids gets nothing", () => {
  const u = user({ memberships: [{ brand_id: BRAND, role: "branch_manager", branch_ids: null }] });
  assert.equal(canEditBranch(u, b1), false);
});

test("user without membership gets nothing", () => {
  assert.equal(canEditBranch(user({}), b1), false);
});

test("only owners and admins can create branches", async () => {
  const { canCreateBranch } = await import("./permissions.ts");
  assert.ok(canCreateBranch(user({ is_admin: true }), OTHER));
  assert.ok(canCreateBranch(user({ memberships: [{ brand_id: BRAND, role: "owner", branch_ids: null }] }), BRAND));
  assert.equal(canCreateBranch(user({ memberships: [{ brand_id: BRAND, role: "owner", branch_ids: null }] }), OTHER), false);
  assert.equal(canCreateBranch(user({ memberships: [{ brand_id: BRAND, role: "branch_manager", branch_ids: ["b1"] }] }), BRAND), false);
});

test("only owners and admins manage offers", async () => {
  const { canManageOffers } = await import("./permissions.ts");
  assert.ok(canManageOffers(user({ memberships: [{ brand_id: BRAND, role: "owner", branch_ids: null }] }), BRAND));
  assert.equal(canManageOffers(user({ memberships: [{ brand_id: BRAND, role: "branch_manager", branch_ids: ["b1"] }] }), BRAND), false);
  assert.equal(canManageOffers(user({ memberships: [{ brand_id: BRAND, role: "owner", branch_ids: null }] }), OTHER), false);
});

test("only admins review brand claims", () => {
  assert.ok(canReviewClaims(user({ is_admin: true })));
  assert.ok(!canReviewClaims(user({ memberships: [{ brand_id: BRAND, role: "owner", branch_ids: null }] })));
});

test("only unverified, listed brands can be claimed", () => {
  assert.ok(canBeClaimed({ verified: false, blocked: false }));
  assert.ok(!canBeClaimed({ verified: true, blocked: false }));
  assert.ok(!canBeClaimed({ verified: false, blocked: true }));
});

test("bulk edit: all branches must be editable, all fields allowed", () => {
  const owner = user({ memberships: [{ brand_id: BRAND, role: "owner", branch_ids: null }] });
  assert.equal(bulkEditProblem(owner, [b1, b2], ["status", "phone"]), null);
  assert.deepEqual(bulkEditProblem(owner, [b1, x], ["phone"]), { kind: "not_found" });
  const mgr = user({ memberships: [{ brand_id: BRAND, role: "branch_manager", branch_ids: ["b1", "b2"] }] });
  assert.equal(bulkEditProblem(mgr, [b1, b2], ["phone", "whatsapp"]), null);
  assert.deepEqual(bulkEditProblem(mgr, [b1, b2], ["phone", "status"]), { kind: "forbidden", fields: ["status"] });
  assert.equal(bulkEditProblem(user({ is_admin: true }), [b1, x], ["status"]), null);
});
