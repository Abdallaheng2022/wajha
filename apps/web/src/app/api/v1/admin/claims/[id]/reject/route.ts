import { z } from "zod";
import { assertSameOrigin, noContent, parse, route } from "@/lib/http";
import { requireUser } from "@/server/auth/session";
import { reject } from "@/server/services/claims.service";

export const POST = route(async (req: Request, ctx: RouteContext<"/api/v1/admin/claims/[id]/reject">) => {
  assertSameOrigin(req);
  const user = await requireUser();
  await reject(user, parse(z.uuid(), (await ctx.params).id));
  return noContent();
});
