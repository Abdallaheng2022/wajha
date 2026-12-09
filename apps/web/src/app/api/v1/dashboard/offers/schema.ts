import { z } from "zod";
import { DESC_MAX, TITLE_MAX } from "@/lib/offers";

const when = z.iso.datetime({ offset: true });

export const OfferFields = {
  title: z.string().trim().min(1).max(TITLE_MAX),
  description: z.string().trim().max(DESC_MAX).nullable(),
  starts_at: when,
  ends_at: when,
  branch_ids: z.array(z.uuid()).max(500).nullable(),
};
