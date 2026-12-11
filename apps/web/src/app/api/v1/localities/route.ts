import type { NextRequest } from "next/server";
import { z } from "zod";
import { ok, parse, route } from "@/lib/http";
import { searchLocalities } from "@/server/services/localities.service";

const Query = z.object({
  q: z.string().trim().min(1).max(100),
  limit: z.coerce.number().int().min(1).max(10).default(5),
});

export const GET = route(async (req: NextRequest) => {
  const p = parse(Query, Object.fromEntries(req.nextUrl.searchParams));
  return ok(await searchLocalities(p.q, p.limit));
});
