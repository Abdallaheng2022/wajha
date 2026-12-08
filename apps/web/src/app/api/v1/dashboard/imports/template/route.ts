import type { NextRequest } from "next/server";
import { z } from "zod";
import { parse, route } from "@/lib/http";
import { requireUser } from "@/server/auth/session";
import { buildTemplate } from "@/server/services/imports.service";

export const GET = route(async (req: NextRequest) => {
  const user = await requireUser();
  const { brand_id } = parse(z.object({ brand_id: z.uuid() }), Object.fromEntries(req.nextUrl.searchParams));
  return new Response(await buildTemplate(user, brand_id), {
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="wajha-branches.xlsx"`,
      "cache-control": "no-store",
    },
  });
});
