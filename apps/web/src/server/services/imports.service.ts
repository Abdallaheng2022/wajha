import "server-only";
import ExcelJS from "exceljs";
import { bumpCacheVersion } from "@/lib/cache";
import { HttpError } from "@/lib/http";
import { canCreateBranch, canEditBranch, editableFields } from "@/server/auth/permissions";
import { mapHeaders, MAX_ROWS, planImport, type Existing } from "@/server/imports/branch-import";
import { enqueueMeiliSync } from "@/server/jobs/meili-sync";
import { applyImport, findBrandBranches, findUserBrands } from "@/server/repositories/imports.repository";
import type { SessionUser } from "@/types/auth";
import type { BrandOption, ImportPreview } from "@/types/import";

const COLUMNS = [
  { key: "id", header: "المعرف", width: 38 }, { key: "name", header: "اسم الفرع", width: 24 },
  { key: "address", header: "العنوان", width: 36 }, { key: "phone", header: "الهاتف", width: 18 },
  { key: "whatsapp", header: "واتساب", width: 18 }, { key: "status", header: "الحالة", width: 12 },
  { key: "lat", header: "خط العرض", width: 12 }, { key: "lng", header: "خط الطول", width: 12 },
];
const STATUS_AR = { active: "ظاهر", hidden: "مخفي", closed: "مغلق" } as Record<string, string>;

export async function listImportBrands(user: SessionUser): Promise<BrandOption[]> {
  return (await findUserBrands(user)).map((b) => ({ ...b, can_create: canCreateBranch(user, b.id) }));
}

/** Brand the user belongs to, else 404 (same rule as branches). */
async function brandBranches(user: SessionUser, brandId: string) {
  if (!(await findUserBrands(user)).some((b) => b.id === brandId)) throw new HttpError(404, "not_found", "العلامة غير موجودة");
  return (await findBrandBranches(brandId)).filter((b) => canEditBranch(user, { id: b.id, brand_id: brandId }));
}

/** The user's current branches as a ready-to-edit sheet (round-trips through import). */
export async function buildTemplate(user: SessionUser, brandId: string): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("الفروع", { views: [{ rightToLeft: true, state: "frozen", ySplit: 1 }] });
  ws.columns = COLUMNS;
  ws.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
  ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F4C5C" } };
  for (const b of await brandBranches(user, brandId)) ws.addRow({ ...b, status: STATUS_AR[b.status] ?? b.status });
  return wb.xlsx.writeBuffer() as Promise<ArrayBuffer>;
}

const cellText = (v: ExcelJS.CellValue): string => {
  if (v == null) return "";
  if (typeof v === "object") {
    if (v instanceof Date) return v.toISOString();
    if ("richText" in v) return v.richText.map((t) => t.text).join("");
    if ("text" in v) return String(v.text);
    if ("result" in v) return cellText(v.result as ExcelJS.CellValue);
    return "";
  }
  return String(v).trim();
};

async function readSheet(file: ArrayBuffer) {
  const wb = new ExcelJS.Workbook();
  try { await wb.xlsx.load(file); } catch { throw new HttpError(400, "invalid_file", "الملف ليس ملف Excel صالحاً (.xlsx)"); }
  const ws = wb.worksheets[0];
  if (!ws) throw new HttpError(400, "invalid_file", "الملف فارغ");
  const header = (ws.getRow(1).values as ExcelJS.CellValue[]).slice(1).map(cellText);
  const map = mapHeaders(header);
  if (!map) throw new HttpError(400, "invalid_file", "لم نجد أعمدة معروفة. استعمل القالب من زر «تنزيل القالب».");
  const rows: Record<string, string>[] = [];
  for (let r = 2; r <= ws.rowCount; r++) {
    const cells = ws.getRow(r).values as ExcelJS.CellValue[];
    const raw: Record<string, string> = {};
    map.forEach((f, i) => { raw[f] = cellText(cells[i + 1]); });
    if (Object.values(raw).some(Boolean)) rows.push(raw);
  }
  if (!rows.length) throw new HttpError(400, "invalid_file", "لا توجد صفوف في الملف");
  if (rows.length > MAX_ROWS) throw new HttpError(400, "invalid_file", `الحد الأقصى ${MAX_ROWS} صف في الملف الواحد`);
  // Columns absent from the sheet stay undefined → untouched; empty cells clear the field.
  return rows;
}

export async function importBranches(user: SessionUser, brandId: string, file: ArrayBuffer, apply: boolean): Promise<ImportPreview> {
  const existing = new Map<string, Existing>((await brandBranches(user, brandId)).map((b) => [b.id, b]));
  const plan = planImport(await readSheet(file), {
    existing,
    canCreate: canCreateBranch(user, brandId),
    canEdit: (id) => existing.has(id),
    allowStatus: editableFields(user, brandId).includes("status"),
  });
  if (!apply) return { ...plan, applied: false };
  if (plan.summary.error) throw new HttpError(400, "invalid_input", "أصلح الصفوف الخاطئة أولاً", plan);

  const creates = plan.rows.flatMap((r) => (r.action === "create" ? [r.values] : []));
  const updates = plan.rows.flatMap((r) => (r.action === "update" ? [{ before: existing.get(r.id)!, changes: r.changes }] : []));
  if (!creates.length && !updates.length) return { ...plan, applied: true };
  const ids = await applyImport(user.id, brandId, creates, updates);
  await bumpCacheVersion("search");
  enqueueMeiliSync(ids).catch((e) => console.warn("meili sync failed:", (e as Error).message));
  return { ...plan, applied: true };
}
