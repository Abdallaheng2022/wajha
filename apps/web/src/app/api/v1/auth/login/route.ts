import { z } from "zod";
import { assertSameOrigin, noContent, parse, route } from "@/lib/http";
import { login } from "@/server/services/auth.service";

const Body = z.object({ email: z.email().max(200), password: z.string().min(1).max(200) });

export const POST = route(async (req: Request) => {
  assertSameOrigin(req);
  const b = parse(Body, await req.json().catch(() => null));
  await login(b.email, b.password);
  return noContent();
});
