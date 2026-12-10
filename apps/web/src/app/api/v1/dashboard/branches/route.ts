import type { NextRequest } from "next/server";
import { z } from "zod";
import { assertSameOrigin, ok, Pagination, parse, route } from "@/lib/http";
import { requireUser } from "@/server/auth/session";
import { bulkUpdateBranches, listManagedBranches } from "@/server/services/dashboard.service";

export const GET = route(async (req: NextRequest) => {
  const user = await requireUser();
  const p = parse(Pagination, Object.fromEntries(req.nextUrl.searchParams));
  const { items, total } = await listManagedBranches(user, p.page, p.limit);
  return ok(items, { page: p.page, limit: p.limit, total });
});

const phone = z.string().trim().regex(/^\+?[0-9 ]{7,20}$/, "رقم غير صالح").nullable().optional()
  .or(z.literal("").transform(() => null));

/** Bulk edit: only fields that make sense on many branches at once (not name/address). */
const Bulk = z.strictObject({
  ids: z.array(z.uuid()).min(1).max(500),
  changes: z.strictObject({ status: z.enum(["active", "hidden", "closed"]).optional(), phone, whatsapp: phone }),
});

export const PATCH = route(async (req: Request) => {
  assertSameOrigin(req);
  const user = await requireUser();
  const { ids, changes } = parse(Bulk, await req.json().catch(() => null));
  const items = await bulkUpdateBranches(user, ids, changes);
  return ok(items, { page: 1, limit: items.length, total: items.length });
});
