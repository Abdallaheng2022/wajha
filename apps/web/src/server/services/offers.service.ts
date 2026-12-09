import "server-only";
import { HttpError } from "@/lib/http";
import { validateOffer } from "@/lib/offers";
import { canManageOffers } from "@/server/auth/permissions";
import {
  countBrandBranches, deleteOffer, findOfferById, findOffers, insertOffer, updateOffer,
} from "@/server/repositories/offers.repository";
import type { SessionUser } from "@/types/auth";
import type { OfferInput } from "@/types/offer";

// Offers are live data (shown by time window on every search), so nothing is cached or indexed.

function assertBrand(user: SessionUser, brandId: string) {
  if (!canManageOffers(user, brandId)) throw new HttpError(404, "not_found", "العلامة غير موجودة");
}

async function ownedOffer(user: SessionUser, id: string) {
  const o = await findOfferById(id);
  if (!o || !canManageOffers(user, o.brand_id)) throw new HttpError(404, "not_found", "العرض غير موجود");
  return o;
}

async function check(brandId: string, input: OfferInput, isNew: boolean) {
  const errors = validateOffer(input, { isNew });
  if (errors.length) throw new HttpError(400, "invalid_input", errors[0], { errors });
  const ids = input.branch_ids ? [...new Set(input.branch_ids)] : null;
  if (ids && (await countBrandBranches(brandId, ids)) !== ids.length)
    throw new HttpError(400, "invalid_input", "بعض الفروع المختارة ليست من هذه العلامة");
  return { ...input, branch_ids: ids };
}

export async function listOffers(user: SessionUser, brandId: string, page: number, limit: number) {
  assertBrand(user, brandId);
  return findOffers(brandId, page, limit);
}

export async function createOffer(user: SessionUser, brandId: string, input: OfferInput) {
  assertBrand(user, brandId);
  return insertOffer(user.id, brandId, await check(brandId, input, true));
}

export async function editOffer(user: SessionUser, id: string, patch: Partial<OfferInput>) {
  const before = await ownedOffer(user, id);
  if (!Object.keys(patch).length) throw new HttpError(400, "invalid_input", "لا توجد تغييرات");
  const next: OfferInput = {
    title: before.title, description: before.description, starts_at: new Date(before.starts_at).toISOString(),
    ends_at: new Date(before.ends_at).toISOString(), branch_ids: before.branch_ids, ...patch,
  };
  return updateOffer(user.id, before, await check(before.brand_id, next, false));
}

export async function removeOffer(user: SessionUser, id: string) {
  await deleteOffer(user.id, await ownedOffer(user, id));
}
