import { Icon, type IconName } from "@/components/ui/Icon";
import type { ImportRow, ImportSummary } from "@/types/import";

const KIND: Record<ImportRow["action"], { l: string; c: string; i: IconName }> = {
  create: { l: "جديد", c: "bg-brand-50 text-brand ring-brand-100", i: "plus" },
  update: { l: "تعديل", c: "bg-accent-50 text-accent ring-orange-200", i: "check" },
  unchanged: { l: "بلا تغيير", c: "bg-gray-100 text-gray-500 ring-gray-200", i: "check" },
  error: { l: "خطأ", c: "bg-red-50 text-red-700 ring-red-200", i: "alert" },
};
const FIELD: Record<string, string> = {
  name: "الاسم", address: "العنوان", phone: "الهاتف", whatsapp: "واتساب", status: "الحالة", lat: "خط العرض", lng: "خط الطول",
};
const STATUS: Record<string, string> = { active: "ظاهر", hidden: "مخفي", closed: "مغلق" };
const show = (k: string, v: unknown) => (v == null || v === "" ? "—" : k === "status" ? STATUS[String(v)] ?? String(v) : String(v));

function Detail({ r }: { r: ImportRow }) {
  if (r.action === "error") return <ul className="space-y-0.5 text-red-700">{r.errors.map((e) => <li key={e}>{e}</li>)}</ul>;
  if (r.action === "unchanged") return <span className="text-gray-400">{r.label}</span>;
  const vals = r.action === "create" ? r.values : r.changes;
  return (
    <div>
      <p className="font-medium text-gray-900">{r.action === "create" ? (r.values.name ?? r.values.address ?? "فرع جديد") : r.label}</p>
      <p className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-gray-500">
        {Object.entries(vals).filter(([k]) => k !== "lng").map(([k, v]) => (
          <span key={k}>{FIELD[k]}: <bdi dir={["phone", "whatsapp", "lat"].includes(k) ? "ltr" : undefined} className="text-gray-800">{k === "lat" ? `${vals.lat}, ${vals.lng}` : show(k, v)}</bdi></span>
        ))}
      </p>
    </div>
  );
}

export function ImportPreviewTable({ rows, summary }: { rows: ImportRow[]; summary: ImportSummary }) {
  // Errors first: they block applying the file.
  const sorted = [...rows].sort((a, b) => Number(b.action === "error") - Number(a.action === "error") || a.row - b.row);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {(Object.keys(KIND) as ImportRow["action"][]).map((k) => (
          <span key={k} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium ring-1 ${KIND[k].c}`}>
            <Icon name={KIND[k].i} className="size-4" />{KIND[k].l}: {summary[k]}
          </span>
        ))}
      </div>
      <div className="scroll-thin max-h-96 overflow-y-auto rounded-xl border border-gray-200">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-gray-50 text-xs text-gray-500">
            <tr><th className="p-2 text-start font-medium">الصف</th><th className="p-2 text-start font-medium">النتيجة</th><th className="p-2 text-start font-medium">التفاصيل</th></tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {sorted.map((r) => (
              <tr key={r.row} className={r.action === "error" ? "bg-red-50/40" : ""}>
                <td className="p-2 align-top text-gray-500">{r.row}</td>
                <td className="p-2 align-top">
                  <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${KIND[r.action].c}`}>{KIND[r.action].l}</span>
                </td>
                <td className="p-2 align-top"><Detail r={r} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
