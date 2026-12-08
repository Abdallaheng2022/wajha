import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { searchBranches } from "@/lib/search";
import { db } from "@/lib/db";

const Query = z.object({
  q: z.string().trim().min(1).max(100),
  lat: z.coerce.number().min(35).max(43).optional(),
  lng: z.coerce.number().min(25).max(45).optional(),
  open_now: z.enum(["0", "1"]).optional(),
  lang: z.enum(["ar", "tr", "en"]).default("ar"),
});

export async function GET(req: NextRequest) {
  const parsed = Query.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!parsed.success)
    return NextResponse.json({ error: "invalid_query" }, { status: 400 });
  const p = parsed.data;

  const results = await searchBranches({
    q: p.q, lat: p.lat, lng: p.lng, openNow: p.open_now === "1", lang: p.lang,
  });

  // Anonymous search event: query text + neighbourhood only, no IP or user id (KVKK).
  db.query(
    `INSERT INTO events (type, query, mahalle_id)
     VALUES ('search', $1, (SELECT id FROM areas WHERE level='mahalle'
        AND $2::float IS NOT NULL AND ST_Contains(geom, ST_SetSRID(ST_MakePoint($3,$2),4326)) LIMIT 1))`,
    [p.q, p.lat ?? null, p.lng ?? null],
  ).catch(() => {});

  return NextResponse.json({ results });
}
