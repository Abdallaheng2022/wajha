import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";

// Anonymous lead events for brand reports. No IP, no user id, no coordinates stored.
const Event = z.object({
  type: z.enum(["view", "call", "directions", "whatsapp"]),
  branch_id: z.uuid(),
});

export async function POST(req: NextRequest) {
  const parsed = Event.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return NextResponse.json({ error: "invalid" }, { status: 400 });
  await db.query(
    `INSERT INTO events (type, branch_id, mahalle_id)
     SELECT $1, id, mahalle_id FROM branches WHERE id = $2`,
    [parsed.data.type, parsed.data.branch_id],
  );
  return new NextResponse(null, { status: 204 });
}
