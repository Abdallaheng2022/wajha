import type { ImportField, ImportRow, ImportSummary, ImportValues } from "../../types/import.ts";

// Pure import planning (no I/O) so the rules are unit-testable.
// Raw sheet rows → validated rows → plan against the brand's existing branches.

export const MAX_ROWS = 2000;

const HEADERS: Record<ImportField | "id", string[]> = {
  id: ["id", "المعرف", "معرف الفرع", "رقم الفرع"],
  name: ["name", "الاسم", "اسم الفرع", "şube", "sube"],
  address: ["address", "العنوان", "adres"],
  phone: ["phone", "الهاتف", "رقم الهاتف", "telefon"],
  whatsapp: ["whatsapp", "واتساب", "واتس اب"],
  status: ["status", "الحالة", "durum"],
  lat: ["lat", "latitude", "خط العرض", "enlem"],
  lng: ["lng", "lon", "long", "longitude", "خط الطول", "boylam"],
};
const STATUS: Record<string, "active" | "hidden" | "closed"> = {
  active: "active", "ظاهر": "active", aktif: "active",
  hidden: "hidden", "مخفي": "hidden", gizli: "hidden",
  closed: "closed", "مغلق": "closed", "مغلق نهائيا": "closed", "مغلق نهائياً": "closed", kapalı: "closed",
};
const PHONE = /^\+?[0-9 ]{7,20}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Turkey bounding box — catches swapped lat/lng and typos.
const inTurkey = (lat: number, lng: number) => lat >= 35.8 && lat <= 42.2 && lng >= 25.6 && lng <= 44.9;

export type Existing = { id: string; name: string | null; address: string | null; phone: string | null;
  whatsapp: string | null; status: string; lat: number; lng: number };
export type PlanContext = {
  existing: Map<string, Existing>;   // the brand's branches
  canCreate: boolean;                // owners/admins only
  canEdit: (id: string) => boolean;  // per-branch rule (managers)
  allowStatus: boolean;
};

const norm = (s: string) => s.trim().toLowerCase().replace(/[ًٌٍَُِّْ]/g, "").replace(/\s+/g, " ");

/** Maps header cells to fields; unknown columns are ignored. Returns null if no known column. */
export function mapHeaders(header: string[]): Map<number, ImportField | "id"> | null {
  const out = new Map<number, ImportField | "id">();
  header.forEach((h, i) => {
    const f = (Object.keys(HEADERS) as (ImportField | "id")[]).find((k) => HEADERS[k].some((a) => norm(a) === norm(h)));
    if (f && ![...out.values()].includes(f)) out.set(i, f);
  });
  return out.size ? out : null;
}

function validate(raw: Record<string, string>) {
  const errors: string[] = [];
  const v: ImportValues = {};
  const str = (k: "name" | "address", max: number) => {
    if (raw[k] === undefined) return;
    if (raw[k].length > max) errors.push(`${k === "name" ? "الاسم" : "العنوان"} أطول من ${max} حرفاً`);
    v[k] = raw[k] || null;
  };
  str("name", 120);
  str("address", 300);
  for (const k of ["phone", "whatsapp"] as const) {
    if (raw[k] === undefined) continue;
    if (raw[k] && !PHONE.test(raw[k])) errors.push(`${k === "phone" ? "الهاتف" : "واتساب"} غير صالح: ${raw[k]}`);
    v[k] = raw[k] || null;
  }
  if (raw.status) {
    const s = STATUS[norm(raw.status)];
    if (!s) errors.push(`حالة غير معروفة: ${raw.status}`);
    else v.status = s;
  }
  if (raw.lat || raw.lng) {
    const lat = Number(raw.lat?.replace(",", ".")), lng = Number(raw.lng?.replace(",", "."));
    if (!raw.lat || !raw.lng || !Number.isFinite(lat) || !Number.isFinite(lng)) errors.push("الإحداثيات ناقصة أو غير رقمية");
    else if (!inTurkey(lat, lng)) errors.push("الإحداثيات خارج تركيا (هل بدّلت خط العرض بخط الطول؟)");
    else { v.lat = lat; v.lng = lng; }
  }
  return { v, errors };
}

/** Builds the plan. Row numbers are spreadsheet rows (header = 1). */
export function planImport(rows: Record<string, string>[], ctx: PlanContext): { rows: ImportRow[]; summary: ImportSummary } {
  const seen = new Set<string>();
  const out: ImportRow[] = rows.map((raw, i): ImportRow => {
    const row = i + 2;
    const { v, errors } = validate(raw);
    const id = raw.id?.trim();

    if (!id) {
      if (!ctx.canCreate) errors.push("إضافة فروع جديدة لمالك العلامة فقط");
      if (v.lat === undefined && !errors.some((e) => e.includes("الإحداثيات"))) errors.push("الفرع الجديد يحتاج خط العرض وخط الطول");
      return errors.length ? { row, action: "error", errors } : { row, action: "create", values: v };
    }
    const cur = UUID.test(id) ? ctx.existing.get(id.toLowerCase()) : undefined;
    // Same message for "not found" and "not yours" (mirrors the API's 404 rule).
    if (!cur || !ctx.canEdit(cur.id)) return { row, action: "error", errors: [`لا يوجد فرع بالمعرّف ${id}`, ...errors] };
    if (seen.has(cur.id)) errors.push("الفرع مكرّر في الملف");
    seen.add(cur.id);
    // Status is only refused when it would actually change (managers re-upload the same template).
    if (v.status && v.status !== cur.status && !ctx.allowStatus) errors.push("تغيير الحالة لمالك العلامة فقط");
    if (errors.length) return { row, action: "error", errors };

    const changes: ImportValues = {};
    for (const [k, val] of Object.entries(v) as [ImportField, string | number | null][]) {
      if (k === "lat" || k === "lng") {
        if (Math.abs(Number(val) - cur[k]) > 1e-6) { changes.lat = v.lat; changes.lng = v.lng; }
      } else if ((cur[k] ?? null) !== val) changes[k] = val;
    }
    const label = cur.name ?? cur.address ?? id;
    return Object.keys(changes).length
      ? { row, action: "update", id: cur.id, label, changes }
      : { row, action: "unchanged", id: cur.id, label };
  });
  const summary: ImportSummary = { create: 0, update: 0, unchanged: 0, error: 0 };
  for (const r of out) summary[r.action]++;
  return { rows: out, summary };
}
