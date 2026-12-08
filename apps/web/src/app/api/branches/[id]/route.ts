import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { db, LOCAL_NOW } from "@/lib/db";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success)
    return NextResponse.json({ error: "not_found" }, { status: 404 });

  const { rows } = await db.query(
    `SELECT b.id, b.name, b.address, ST_X(b.geom) lng, ST_Y(b.geom) lat,
            b.phone, b.whatsapp, b.updated_at,
            r.slug brand_slug, r.name_ar, r.name_tr, r.name_en, r.logo_url,
            r.verified_at IS NOT NULL verified,
            is_open_at(b.id, ${LOCAL_NOW}) open_now,
            minutes_to_close(b.id, ${LOCAL_NOW}) minutes_to_close,
            (SELECT coalesce(json_agg(json_build_object(
                'weekday', weekday, 'special_date', special_date,
                'open', to_char(open,'HH24:MI'), 'close', to_char(close,'HH24:MI'),
                'is_closed', is_closed) ORDER BY special_date NULLS FIRST, weekday), '[]')
             FROM opening_hours WHERE branch_id = b.id
               AND (special_date IS NULL OR special_date >= current_date)) hours,
            (SELECT coalesce(json_agg(json_build_object('id', o.id, 'title', o.title,
                'ends_at', o.ends_at)), '[]')
             FROM offers o WHERE o.brand_id = r.id AND now() BETWEEN o.starts_at AND o.ends_at
               AND (o.branch_ids IS NULL OR b.id = ANY(o.branch_ids))) offers
     FROM branches b JOIN brands r ON r.id = b.brand_id
     WHERE b.id = $1 AND b.status = 'active'`,
    [id],
  );
  if (!rows[0]) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json(rows[0]);
}
