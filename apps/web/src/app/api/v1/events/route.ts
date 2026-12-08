import type { NextRequest } from "next/server";
import { z } from "zod";
import { noContent, parse, route } from "@/lib/http";
import { recordEvent } from "@/server/services/branches.service";

const Event = z.object({
  type: z.enum(["view", "call", "directions", "whatsapp"]),
  branch_id: z.uuid(),
});

export const POST = route(async (req: NextRequest) => {
  const e = parse(Event, await req.json().catch(() => null));
  await recordEvent(e.type, e.branch_id);
  return noContent();
});
