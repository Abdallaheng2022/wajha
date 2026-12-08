export type Role = "owner" | "branch_manager";

export type Membership = { brand_id: string; role: Role; branch_ids: string[] | null };

export type SessionUser = { id: string; email: string; is_admin: boolean; memberships: Membership[] };

export type ManagedBranch = {
  id: string;
  brand_id: string;
  brand_name: string;
  name: string | null;
  address: string | null;
  phone: string | null;
  whatsapp: string | null;
  status: "active" | "hidden" | "closed";
  updated_at: string;
};
