import type { NextRequest } from "next/server";
import { z } from "zod";
import { assertSameOrigin, ok, parse, route } from "@/lib/http";
import { finishSetup, getSetup } from "@/server/services/claims.service";

const Token = z.string().regex(/^[\w-]{43}$/);

export const GET = route(async (req: NextRequest) => {
  const { token } = parse(z.object({ token: Token }), Object.fromEntries(req.nextUrl.searchParams));
  return ok(await getSetup(token));
});

const Body = z.strictObject({ token: Token, password: z.string().min(12).max(200).nullable().default(null) });

export const POST = route(async (req: Request) => {
  assertSameOrigin(req);
  const b = parse(Body, await req.json().catch(() => null));
  return ok(await finishSetup(b.token, b.password));
});
