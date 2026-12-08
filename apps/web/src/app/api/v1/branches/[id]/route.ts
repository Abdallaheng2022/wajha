import { z } from "zod";
import { HttpError, ok, route } from "@/lib/http";
import { getBranch } from "@/server/services/branches.service";

export const GET = route(async (_req: Request, ctx: RouteContext<"/api/v1/branches/[id]">) => {
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) throw new HttpError(404, "not_found", "الفرع غير موجود");
  return ok(await getBranch(id));
});
