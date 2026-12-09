export type OfferState = "scheduled" | "active" | "ended";

export type Offer = {
  id: string;
  brand_id: string;
  title: string;
  description: string | null;
  starts_at: string; // ISO
  ends_at: string;   // ISO
  branch_ids: string[] | null; // null = all branches
  state: OfferState;
};

export type OfferInput = Pick<Offer, "title" | "description" | "starts_at" | "ends_at" | "branch_ids">;
