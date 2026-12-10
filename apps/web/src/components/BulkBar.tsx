"use client";

import { useState } from "react";
import { HoursDialog } from "@/components/hours/HoursDialog";
import { Icon } from "@/components/ui/Icon";
import { ApiClientError, bulkUpdateMyBranches, type BulkChanges } from "@/lib/api-client";
import type { ManagedBranch } from "@/types/auth";

type Props = {
  selected: ManagedBranch[];
  /** All selected branches' brands allow status changes (owner/admin); the server re-checks. */
  canChangeStatus: boolean;
  onSaved: (updated: ManagedBranch[]) => void;
  onClear: () => void;
};

const input = "min-w-0 flex-1 basis-32 sm:w-36 sm:flex-none rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 outline-none focus:border-brand focus:ring-2 focus:ring-brand-100";

/** Sticky bar for the same change on many branches: status, phone, WhatsApp, or hours. */
export function BulkBar({ selected, canChangeStatus, onSaved, onClear }: Props) {
  const [status, setStatus] = useState("");
  const [phone, setPhone] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [hours, setHours] = useState(false);

  const changes: BulkChanges = {
    ...(status && { status: status as ManagedBranch["status"] }),
    ...(phone.trim() && { phone: phone.trim() }),
    ...(whatsapp.trim() && { whatsapp: whatsapp.trim() }),
  };
  const n = selected.length;
  const sameBrand = new Set(selected.map((b) => b.brand_id)).size === 1;

  async function apply() {
    // Hiding/closing many branches is hard to spot afterwards: confirm it.
    if (changes.status && changes.status !== "active"
      && !window.confirm(`سيتم ${changes.status === "hidden" ? "إخفاء" : "إغلاق"} ${n} فرعاً. متابعة؟`)) return;
    setBusy(true);
    setMsg(null);
    try {
      const { data } = await bulkUpdateMyBranches(selected.map((b) => b.id), changes);
      onSaved(data);
      setStatus(""); setPhone(""); setWhatsapp("");
      setMsg({ ok: true, text: `تم تحديث ${data.length} فرعاً` });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof ApiClientError ? e.message : "تعذّر الحفظ، لم يتغيّر شيء" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div role="region" aria-label="تعديل جماعي" className="sticky bottom-3 z-20 rounded-2xl border border-brand-100 bg-white/95 p-3 shadow-lg backdrop-blur">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-brand px-3 py-1 text-sm font-semibold text-white">
          <bdi dir="ltr">{n}</bdi> محدد
        </span>
        {canChangeStatus && (
          <select aria-label="الحالة" value={status} onChange={(e) => { setStatus(e.target.value); setMsg(null); }} className={input}>
            <option value="">الحالة: بلا تغيير</option>
            <option value="active">إظهار</option>
            <option value="hidden">إخفاء</option>
            <option value="closed">إغلاق نهائي</option>
          </select>
        )}
        <input aria-label="هاتف جديد لكل المحدد" placeholder="هاتف جديد" dir="ltr" value={phone}
          onChange={(e) => { setPhone(e.target.value); setMsg(null); }} className={input} />
        <input aria-label="واتساب جديد لكل المحدد" placeholder="واتساب جديد" dir="ltr" value={whatsapp}
          onChange={(e) => { setWhatsapp(e.target.value); setMsg(null); }} className={input} />
        <button type="button" onClick={apply} disabled={busy || !Object.keys(changes).length}
          className="rounded-xl bg-accent px-4 py-2 text-sm font-medium text-white shadow-sm hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-40">
          {busy ? "جارٍ الحفظ…" : "طبّق على المحدد"}
        </button>
        {sameBrand && (
          <button type="button" onClick={() => setHours(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50">
            <Icon name="clock" className="size-4" /> ساعات العمل
          </button>
        )}
        <button type="button" onClick={onClear} className="ms-auto rounded-xl px-3 py-2 text-sm text-gray-500 hover:bg-gray-100">
          إلغاء التحديد
        </button>
      </div>
      {msg && (
        <p role="status" className={`mt-2 text-sm ${msg.ok ? "text-green-700" : "text-red-700"}`}>{msg.text}</p>
      )}
      {hours && (
        <HoursDialog branch={selected[0]} siblings={selected.slice(1)} preselect={selected.slice(1).map((b) => b.id)}
          onClose={() => setHours(false)} />
      )}
    </div>
  );
}
