import { z } from "zod";
import { assertSameOrigin, HttpError, ok, parse, route } from "@/lib/http";
import { CLOSE_RE, DATE_RE, OPEN_RE } from "@/lib/schedule";
import { requireUser } from "@/server/auth/session";
import { getHours, saveHours } from "@/server/services/hours.service";

const Interval = z.strictObject({ open: z.string().regex(OPEN_RE), close: z.string().regex(CLOSE_RE) });
const Body = z.strictObject({
  weekly: z.array(z.strictObject({ weekday: z.int().min(0).max(6), intervals: z.array(Interval).max(3) })).length(7),
  special: z.array(z.strictObject({ date: z.string().regex(DATE_RE), intervals: z.array(Interval).max(3) })).max(60),
  apply_to: z.array(z.uuid()).max(500).optional(),
});

type Ctx = RouteContext<"/api/v1/dashboard/branches/[id]/hours">;
const branchId = async (ctx: Ctx) => {
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) throw new HttpError(404, "not_found", "الفرع غير موجود");
  return id;
};

export const GET = route(async (_req: Request, ctx: Ctx) => {
  const user = await requireUser();
  return ok(await getHours(user, await branchId(ctx)));
});

export const PUT = route(async (req: Request, ctx: Ctx) => {
  assertSameOrigin(req);
  const user = await requireUser();
  const id = await branchId(ctx);
  const { apply_to, ...schedule } = parse(Body, await req.json().catch(() => null));
  return ok(await saveHours(user, id, schedule, apply_to));
});
