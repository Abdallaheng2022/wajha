import { z } from "zod";
import { assertSameOrigin, HttpError, noContent, ok, parse, route } from "@/lib/http";
import { requireUser } from "@/server/auth/session";
import { editOffer, removeOffer } from "@/server/services/offers.service";
import { OfferFields } from "../schema";

const Patch = z.strictObject(OfferFields).partial();
type Ctx = RouteContext<"/api/v1/dashboard/offers/[id]">;

async function offerId(ctx: Ctx) {
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) throw new HttpError(404, "not_found", "العرض غير موجود");
  return id;
}

export const PATCH = route(async (req: Request, ctx: Ctx) => {
  assertSameOrigin(req);
  const user = await requireUser();
  const id = await offerId(ctx);
  return ok(await editOffer(user, id, parse(Patch, await req.json().catch(() => null))));
});

export const DELETE = route(async (req: Request, ctx: Ctx) => {
  assertSameOrigin(req);
  const user = await requireUser();
  await removeOffer(user, await offerId(ctx));
  return noContent();
});
