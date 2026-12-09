import type { NextRequest } from "next/server";
import { z } from "zod";
import { assertSameOrigin, ok, Pagination, parse, route } from "@/lib/http";
import { requireUser } from "@/server/auth/session";
import { createOffer, listOffers } from "@/server/services/offers.service";
import { OfferFields } from "./schema";

const Query = Pagination.extend({ brand_id: z.uuid() });
const Body = z.strictObject({ brand_id: z.uuid(), ...OfferFields, description: OfferFields.description.optional().default(null) });

export const GET = route(async (req: NextRequest) => {
  const user = await requireUser();
  const q = parse(Query, Object.fromEntries(req.nextUrl.searchParams));
  const { items, total } = await listOffers(user, q.brand_id, q.page, q.limit);
  return ok(items, { page: q.page, limit: q.limit, total });
});

export const POST = route(async (req: Request) => {
  assertSameOrigin(req);
  const user = await requireUser();
  const { brand_id, ...input } = parse(Body, await req.json().catch(() => null));
  return ok(await createOffer(user, brand_id, input), undefined, 201);
});
