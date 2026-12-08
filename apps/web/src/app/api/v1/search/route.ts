import type { NextRequest } from "next/server";
import { z } from "zod";
import { ok, Pagination, parse, route } from "@/lib/http";
import { searchBranches } from "@/server/services/search.service";

const Query = Pagination.extend({
  q: z.string().trim().min(1).max(100),
  lat: z.coerce.number().min(35).max(43).optional(),
  lng: z.coerce.number().min(25).max(45).optional(),
  open_now: z.enum(["0", "1"]).optional(),
  lang: z.enum(["ar", "tr", "en"]).default("ar"),
});

export const GET = route(async (req: NextRequest) => {
  const p = parse(Query, Object.fromEntries(req.nextUrl.searchParams));
  const { items, meta } = await searchBranches({
    q: p.q, lat: p.lat, lng: p.lng, openNow: p.open_now === "1", lang: p.lang, page: p.page, limit: p.limit,
  });
  return ok(items, meta);
});
