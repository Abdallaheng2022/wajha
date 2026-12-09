import { ok, route } from "@/lib/http";
import { getClaimableBrand } from "@/server/services/claims.service";

export const GET = route(async (_req: Request, ctx: RouteContext<"/api/v1/brands/[slug]">) => {
  const { slug } = await ctx.params;
  return ok(await getClaimableBrand(slug));
});
