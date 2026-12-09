import { z } from "zod";
import { assertSameOrigin, ok, parse, route } from "@/lib/http";
import { requireUser } from "@/server/auth/session";
import { approve } from "@/server/services/claims.service";

export const POST = route(async (req: Request, ctx: RouteContext<"/api/v1/admin/claims/[id]/approve">) => {
  assertSameOrigin(req);
  const user = await requireUser();
  const id = parse(z.uuid(), (await ctx.params).id);
  return ok(await approve(user, id, new URL(req.headers.get("origin")!).origin));
});
