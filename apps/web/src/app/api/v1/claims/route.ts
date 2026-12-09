import { z } from "zod";
import { assertSameOrigin, noContent, parse, route } from "@/lib/http";
import { submitClaim } from "@/server/services/claims.service";

const text = (min: number, max: number) => z.string().trim().min(min).max(max);
const Body = z.strictObject({
  brand_slug: text(1, 80),
  name: text(2, 80),
  email: z.email().max(200),
  phone: z.string().trim().regex(/^\+?[\d\s()-]{7,20}$/),
  job_title: text(2, 80),
  message: text(0, 500).nullable().default(null).transform((m) => m || null),
  // Honeypot: hidden from people, bots fill it in.
  website: z.string().max(0).optional(),
});

export const POST = route(async (req: Request) => {
  assertSameOrigin(req);
  const { website, ...input } = parse(Body, await req.json().catch(() => null));
  void website;
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  await submitClaim(input, ip);
  return noContent();
});
