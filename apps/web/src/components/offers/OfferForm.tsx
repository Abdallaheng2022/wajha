"use client";

import { useState } from "react";
import { fromIstanbulInput, toIstanbulInput } from "@/lib/format";
import { DESC_MAX, TITLE_MAX, validateOffer } from "@/lib/offers";
import type { ManagedBranch } from "@/types/auth";
import type { Offer, OfferInput } from "@/types/offer";

type Props = { offer?: Offer; branches: ManagedBranch[]; busy: boolean; error: string | null;
  onSubmit: (o: OfferInput) => void; onCancel: () => void };

const inputCls = "mt-1 block w-full rounded-xl border border-gray-200 bg-gray-50/60 px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-brand focus:bg-white focus:ring-2 focus:ring-brand-100";
const inDays = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString();

export function OfferForm({ offer, branches, busy, error, onSubmit, onCancel }: Props) {
  const [title, setTitle] = useState(offer?.title ?? "");
  const [desc, setDesc] = useState(offer?.description ?? "");
  const [start, setStart] = useState(toIstanbulInput(offer?.starts_at ?? new Date().toISOString()));
  const [end, setEnd] = useState(toIstanbulInput(offer?.ends_at ?? inDays(7)));
  const [ids, setIds] = useState<string[] | null>(offer?.branch_ids ?? null);
  const [touched, setTouched] = useState(false);

  const input: OfferInput = { title, description: desc.trim() || null, starts_at: fromIstanbulInput(start), ends_at: fromIstanbulInput(end), branch_ids: ids };
  const errors = validateOffer(input, { isNew: !offer });
  const toggle = (id: string) => setIds((xs) => (xs!.includes(id) ? xs!.filter((x) => x !== id) : [...xs!, id]));

  return (
    <form className="space-y-4 rounded-2xl border border-brand-100 bg-brand-50/40 p-4"
      onSubmit={(e) => { e.preventDefault(); setTouched(true); if (!errors.length) onSubmit(input); }}>
      <h3 className="font-semibold text-brand-900">{offer ? "تعديل العرض" : "عرض جديد"}</h3>
      <label className="block text-xs font-medium text-gray-500">
        العنوان <span className="text-gray-400">({title.length}/{TITLE_MAX})</span>
        <input value={title} maxLength={TITLE_MAX} onChange={(e) => setTitle(e.target.value)} placeholder="مثال: خصم 20٪ على كل السندويشات" className={inputCls} />
      </label>
      <label className="block text-xs font-medium text-gray-500">
        التفاصيل (اختياري)
        <textarea value={desc} maxLength={DESC_MAX} rows={2} onChange={(e) => setDesc(e.target.value)} className={inputCls} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-xs font-medium text-gray-500">يبدأ (بتوقيت إسطنبول)
          <input type="datetime-local" dir="ltr" value={start} onChange={(e) => setStart(e.target.value)} className={inputCls} />
        </label>
        <label className="block text-xs font-medium text-gray-500">ينتهي
          <input type="datetime-local" dir="ltr" value={end} onChange={(e) => setEnd(e.target.value)} className={inputCls} />
        </label>
      </div>
      <fieldset>
        <legend className="mb-1.5 text-xs font-medium text-gray-500">يسري في</legend>
        <div className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={ids === null} onClick={() => setIds(null)}
            className={`rounded-full border px-3 py-1.5 text-sm ${ids === null ? "border-brand bg-brand text-white" : "border-gray-200 bg-white text-gray-700"}`}>كل الفروع</button>
          <button type="button" aria-pressed={ids !== null} onClick={() => setIds(ids ?? [])}
            className={`rounded-full border px-3 py-1.5 text-sm ${ids !== null ? "border-brand bg-brand text-white" : "border-gray-200 bg-white text-gray-700"}`}>فروع محددة</button>
        </div>
        {ids !== null && (
          <div className="mt-2 flex flex-wrap gap-2">
            {branches.map((b) => (
              <label key={b.id} className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-sm ${ids.includes(b.id) ? "border-accent bg-accent-50 text-accent" : "border-gray-200 bg-white text-gray-700"}`}>
                <input type="checkbox" className="accent-[#e8651a]" checked={ids.includes(b.id)} onChange={() => toggle(b.id)} />
                {b.name ?? b.address ?? "فرع"}
              </label>
            ))}
          </div>
        )}
      </fieldset>
      {(touched || error) && (errors[0] || error) && <p role="alert" className="text-sm text-red-700">{errors[0] ?? error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="rounded-xl px-4 py-2 text-sm text-gray-600 hover:bg-gray-100">إلغاء</button>
        <button type="submit" disabled={busy}
          className="rounded-xl bg-accent px-5 py-2 text-sm font-medium text-white shadow-sm hover:brightness-95 disabled:opacity-50">
          {busy ? "جارٍ الحفظ…" : offer ? "حفظ التعديل" : "نشر العرض"}
        </button>
      </div>
    </form>
  );
}
