import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { formatDateTime } from "@/lib/format";
import type { ManagedBranch } from "@/types/auth";
import type { Offer } from "@/types/offer";

const STATE = {
  active: { l: "ساري الآن", c: "bg-green-50 text-green-700 ring-green-200" },
  scheduled: { l: "مجدول", c: "bg-brand-50 text-brand ring-brand-100" },
  ended: { l: "انتهى", c: "bg-gray-100 text-gray-500 ring-gray-200" },
} as const;

type Props = { offer: Offer; branches: ManagedBranch[]; busy: boolean; onEdit: () => void; onEnd: () => void; onDelete: () => void };

export function OfferCard({ offer: o, branches, busy, onEdit, onEnd, onDelete }: Props) {
  const [confirm, setConfirm] = useState(false);
  const names = o.branch_ids?.map((id) => branches.find((b) => b.id === id)?.name ?? "فرع").join("، ");
  const btn = "rounded-lg px-2.5 py-1.5 text-sm hover:bg-gray-100 disabled:opacity-50";

  return (
    <li className={`rounded-2xl border bg-white p-4 shadow-sm ${o.state === "ended" ? "border-gray-100 opacity-75" : "border-gray-200"}`}>
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-50 text-accent"><Icon name="tag" className="size-5" /></span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-gray-900">{o.title}</p>
          {o.description && <p className="mt-0.5 text-sm text-gray-500">{o.description}</p>}
          <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
            <span className="inline-flex items-center gap-1"><Icon name="calendar" className="size-3.5" />{formatDateTime(o.starts_at)} ← {formatDateTime(o.ends_at)}</span>
            <span className="inline-flex items-center gap-1"><Icon name="store" className="size-3.5" />{names ?? "كل الفروع"}</span>
          </p>
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${STATE[o.state].c}`}>{STATE[o.state].l}</span>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-end gap-1 border-t border-gray-100 pt-3">
        {confirm ? (
          <>
            <span className="me-auto text-sm text-red-700">حذف العرض نهائياً؟</span>
            <button type="button" onClick={() => setConfirm(false)} className={`${btn} text-gray-600`}>تراجع</button>
            <button type="button" disabled={busy} onClick={onDelete} className="rounded-lg bg-red-600 px-3 py-1.5 text-sm text-white hover:bg-red-700 disabled:opacity-50">حذف</button>
          </>
        ) : (
          <>
            <button type="button" disabled={busy} onClick={onEdit} className={`${btn} text-brand`}>تعديل</button>
            {o.state !== "ended" && <button type="button" disabled={busy} onClick={onEnd} className={`${btn} text-gray-700`}>{o.state === "active" ? "إنهاء الآن" : "إلغاء"}</button>}
            <button type="button" disabled={busy} onClick={() => setConfirm(true)} aria-label={`حذف ${o.title}`} className={`${btn} text-gray-400 hover:text-red-600`}>
              <Icon name="trash" className="size-4" />
            </button>
          </>
        )}
      </div>
    </li>
  );
}
