export type ClaimStatus = "pending" | "approved" | "rejected";

/** Public page: what a visitor sees before claiming a brand. */
export type ClaimableBrand = {
  slug: string;
  name: string;
  name_tr: string;
  branches: number;
  /** Already verified (claimed): new claims are refused. */
  verified: boolean;
};

export type ClaimInput = {
  brand_slug: string;
  name: string;
  email: string;
  phone: string;
  job_title: string;
  message: string | null;
};

/** Admin review list. */
export type BrandClaim = Omit<ClaimInput, "brand_slug"> & {
  id: string;
  brand_id: string;
  brand_name: string;
  brand_verified: boolean;
  branches: number;
  status: ClaimStatus;
  created_at: string;
  reviewed_at: string | null;
};

/** `emailed`: the link was sent to the claimant; the admin still sees it once as a fallback. */
export type ApprovedClaim = { setup_url: string; expires_at: string; emailed: boolean };

/** Setup page: who the link is for. */
export type ClaimSetup = { email: string; brand_name: string; account_exists: boolean };
