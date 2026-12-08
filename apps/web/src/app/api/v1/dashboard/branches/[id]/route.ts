import { z } from "zod";
import { assertSameOrigin, HttpError, ok, parse, route } from "@/lib/http";
import { requireUser } from "@/server/auth/session";
import { updateBranch } from "@/server/services/dashboard.service";

const text = (max: number) => z.string().trim().max(max).transform((v) => v || null).nullable().optional();
const phone = z.string().trim().regex(/^\+?[0-9 ]{7,20}$/, "رقم غير صالح").nullable().optional()
  .or(z.literal("").transform(() => null));

const Body = z.strictObject({
  name: text(120),
  address: text(300),
  phone,
  whatsapp: phone,
  status: z.enum(["active", "hidden", "closed"]).optional(),
});

export const PATCH = route(async (req: Request, ctx: RouteContext<"/api/v1/dashboard/branches/[id]">) => {
  assertSameOrigin(req);
  const user = await requireUser();
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) throw new HttpError(404, "not_found", "الفرع غير موجود");
  const body = parse(Body, await req.json().catch(() => null));
  return ok(await updateBranch(user, id, body));
});
