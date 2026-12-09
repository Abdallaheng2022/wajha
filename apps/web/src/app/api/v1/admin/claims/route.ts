import type { NextRequest } from "next/server";
import { z } from "zod";
import { ok, Pagination, parse, route } from "@/lib/http";
import { requireUser } from "@/server/auth/session";
import { listClaims } from "@/server/services/claims.service";

const Query = Pagination.extend({ status: z.enum(["pending", "approved", "rejected"]).default("pending") });

export const GET = route(async (req: NextRequest) => {
  const user = await requireUser();
  const q = parse(Query, Object.fromEntries(req.nextUrl.searchParams));
  const { items, total } = await listClaims(user, q.status, q.page, q.limit);
  return ok(items, { page: q.page, limit: q.limit, total });
});
