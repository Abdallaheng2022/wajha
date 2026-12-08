"use client";

import { useEffect, useRef, useState } from "react";
import { ImportPreviewTable } from "@/components/ImportPreviewTable";
import { Icon } from "@/components/ui/Icon";
import { ApiClientError, importBranches, importTemplateUrl, listImportBrands } from "@/lib/api-client";
import type { BrandOption, ImportPreview } from "@/types/import";

type Props = { onClose: () => void; onApplied: () => void };

export function ImportPanel({ onClose, onApplied }: Props) {
  const [brands, setBrands] = useState<BrandOption[] | null>(null);
  const [brandId, setBrandId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [busy, setBusy] = useState<"preview" | "apply" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    listImportBrands()
      .then((r) => { setBrands(r.data); setBrandId(r.data[0]?.id ?? ""); })
      .catch(() => setError("تعذّر تحميل العلامات"));
  }, []);

  async function run(f: File, apply: boolean) {
    setBusy(apply ? "apply" : "preview");
    setError(null);
    try {
      const { data } = await importBranches(brandId, f, apply);
      setPreview(data);
      if (apply) onApplied();
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : "تعذّر رفع الملف");
    } finally {
      setBusy(null);
    }
  }

  function pick(f: File | undefined) {
    if (!f) return;
    setFile(f);
    setPreview(null);
    void run(f, false);
  }

  const brand = brands?.find((b) => b.id === brandId);
  const changes = preview ? preview.summary.create + preview.summary.update : 0;

  return (
    <section aria-labelledby="import-title" className="space-y-5 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="import-title" className="text-lg font-bold text-brand-900">استيراد الفروع من Excel</h2>
          <p className="mt-1 text-sm text-gray-500">
            نزّل القالب، عدّل الصفوف أو أضف صفوفاً جديدة بلا معرّف، ثم ارفعه. سترى ما سيتغيّر قبل الحفظ.
          </p>
        </div>
        <button type="button" onClick={onClose} aria-label="إغلاق" className="rounded-full p-2 text-gray-400 hover:bg-gray-100">
          <Icon name="x" className="size-5" />
        </button>
      </div>

      {!brands && !error && <div className="skeleton h-24 rounded-xl" role="status" aria-label="جارٍ التحميل" />}

      {brands && (
        <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
          <label className="text-xs font-medium text-gray-500">
            العلامة
            <select value={brandId} onChange={(e) => { setBrandId(e.target.value); setPreview(null); setFile(null); }}
              className="mt-1 block w-full rounded-xl border border-gray-200 bg-gray-50/60 px-3 py-2.5 text-sm text-gray-900 focus:border-brand focus:outline-none">
              {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </label>
          <a href={brandId ? importTemplateUrl(brandId) : undefined} download
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50">
            <Icon name="download" className="size-4" /> تنزيل القالب
          </a>
          <button type="button" onClick={() => input.current?.click()} disabled={!brandId || !!busy}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-brand px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-50">
            <Icon name="upload" className="size-4" /> {busy === "preview" ? "جارٍ الفحص…" : "رفع ملف"}
          </button>
          <input ref={input} type="file" hidden accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
        </div>
      )}
      {brand && !brand.can_create && (
        <p className="text-xs text-gray-500">بصفتك مدير فرع يمكنك تعديل فروعك فقط؛ إضافة فروع أو تغيير الحالة لمالك العلامة.</p>
      )}

      {error && (
        <p role="alert" className="flex items-center gap-2 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
          <Icon name="alert" className="size-4 shrink-0" />{error}
        </p>
      )}

      {preview && (
        <div className="space-y-4">
          {file && <p className="text-sm text-gray-500">الملف: <bdi className="font-medium text-gray-800">{file.name}</bdi></p>}
          <ImportPreviewTable rows={preview.rows} summary={preview.summary} />
          {preview.applied ? (
            <p role="status" className="flex items-center gap-2 rounded-xl bg-green-50 px-3 py-2 text-sm font-medium text-green-700">
              <Icon name="check" className="size-4" /> تم الحفظ. ستظهر التغييرات في البحث خلال لحظات.
            </p>
          ) : (
            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-gray-100 pt-4">
              {preview.summary.error > 0 && <span className="me-auto text-sm text-red-700">أصلح الصفوف الخاطئة في الملف ثم ارفعه مجدداً.</span>}
              <button type="button" disabled={!file || !!busy || preview.summary.error > 0 || changes === 0}
                onClick={() => file && run(file, true)}
                className="rounded-xl bg-accent px-5 py-2.5 text-sm font-medium text-white shadow-sm hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-40">
                {busy === "apply" ? "جارٍ الحفظ…" : changes ? `حفظ ${changes} تغيير` : "لا توجد تغييرات"}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
