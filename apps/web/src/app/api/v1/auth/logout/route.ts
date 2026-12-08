import { assertSameOrigin, noContent, route } from "@/lib/http";
import { endSession } from "@/server/auth/session";

export const POST = route(async (req: Request) => {
  assertSameOrigin(req);
  await endSession();
  return noContent();
});
