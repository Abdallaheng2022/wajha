import type { NextRequest } from "next/server";
import { ok, Pagination, parse, route } from "@/lib/http";
import { requireUser } from "@/server/auth/session";
import { listManagedBranches } from "@/server/services/dashboard.service";

export const GET = route(async (req: NextRequest) => {
  const user = await requireUser();
  const p = parse(Pagination, Object.fromEntries(req.nextUrl.searchParams));
  const { items, total } = await listManagedBranches(user, p.page, p.limit);
  return ok(items, { page: p.page, limit: p.limit, total });
});
