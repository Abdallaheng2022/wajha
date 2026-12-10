"use client";

import { useState } from "react";
import { HoursDialog } from "@/components/hours/HoursDialog";
import { Icon, type IconName } from "@/components/ui/Icon";
import { ApiClientError, updateMyBranch } from "@/lib/api-client";
import type { ManagedBranch } from "@/types/auth";

const STATUS = {
  active: { l: "ظاهر", c: "bg-green-50 text-green-700 ring-green-200" },
  hidden: { l: "مخفي", c: "bg-amber-50 text-amber-700 ring-amber-200" },
  closed: { l: "مغلق نهائياً", c: "bg-gray-100 text-gray-600 ring-gray-200" },
} as const;

type Key = "name" | "address" | "phone" | "whatsapp";
type Props = {
  branch: ManagedBranch; siblings: ManagedBranch[]; canChangeStatus: boolean; onSaved: (b: ManagedBranch) => void;
  selected: boolean; onToggle: () => void;
};

export function BranchEditRow({ branch, siblings, canChangeStatus, onSaved, selected, onToggle }: Props) {
  const [draft, setDraft] = useState(branch);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [hours, setHours] = useState(false);

  const keys: (keyof ManagedBranch)[] = ["name", "address", "phone", "whatsapp", ...(canChangeStatus ? ["status" as const] : [])];
  const changes = Object.fromEntries(keys.filter((k) => (draft[k] ?? "") !== (branch[k] ?? "")).map((k) => [k, draft[k]]));
  const dirty = Object.keys(changes).length > 0;

  const field = (k: Key, label: string, icon: IconName, ltr = false) => (
    <label className="block text-xs font-medium text-gray-500">
      {label}
      <span className="relative mt-1 block">
        <Icon name={icon} className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
        <input value={draft[k] ?? ""} dir={ltr ? "ltr" : undefined}
          onChange={(e) => { setDraft({ ...draft, [k]: e.target.value }); setMsg(null); }}
          className={`w-full rounded-xl border bg-gray-50/60 py-2 text-sm text-gray-900 outline-none transition focus:border-brand focus:bg-white focus:ring-2 focus:ring-brand-100 ${ltr ? "pe-9 ps-3" : "pe-3 ps-9"} ${(draft[k] ?? "") !== (branch[k] ?? "") ? "border-accent" : "border-gray-200"}`} />
      </span>
    </label>
  );

  async function save() {
    setBusy(true);
    setMsg(null);
    try {
      const { data } = await updateMyBranch(branch.id, changes);
      onSaved(data);
      setDraft(data);
      setMsg({ ok: true, text: "تم الحفظ" });
    } catch (e) {
      setMsg({ ok: false, text: e instanceof ApiClientError ? e.message : "تعذّر الحفظ" });
    } finally {
      setBusy(false);
    }
  }

  const st = STATUS[branch.status];
  return (
    <li className={`flex flex-col rounded-2xl border bg-white p-5 shadow-sm transition hover:shadow-md ${selected ? "border-brand ring-2 ring-brand-100" : "border-gray-200"}`}>
      <div className="mb-4 flex items-start gap-3">
        <input type="checkbox" checked={selected} onChange={onToggle} aria-label={`تحديد ${branch.name || "الفرع"}`}
          className="mt-3 size-5 shrink-0 accent-brand" />
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-lg font-bold text-brand">
          {(branch.brand_name || "؟").charAt(0)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold text-gray-900">{branch.name || "فرع بلا اسم"}</p>
          <p className="truncate text-sm text-gray-500">{branch.brand_name}</p>
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${st.c}`}>{st.l}</span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {field("name", "اسم الفرع", "store")}
        {field("address", "العنوان", "pin")}
        {field("phone", "الهاتف", "phone", true)}
        {field("whatsapp", "واتساب", "chat", true)}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-gray-100 pt-4">
        {canChangeStatus ? (
          <label className="flex items-center gap-2 text-xs font-medium text-gray-500">
            الحالة
            <select value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value as ManagedBranch["status"] })}
              className="rounded-xl border border-gray-200 bg-gray-50/60 px-3 py-2 text-sm text-gray-900 focus:border-brand focus:outline-none">
              {Object.entries(STATUS).map(([v, s]) => <option key={v} value={v}>{s.l}</option>)}
            </select>
          </label>
        ) : (
          <span className="text-xs text-gray-400">تغيير الحالة لمالك العلامة فقط</span>
        )}
        {msg && (
          <span role="status" className={`inline-flex items-center gap-1 text-sm ${msg.ok ? "text-green-700" : "text-red-700"}`}>
            {msg.ok && <Icon name="check" className="size-4" />}{msg.text}
          </span>
        )}
        <button type="button" onClick={() => setHours(true)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50">
          <Icon name="clock" className="size-4" /> ساعات العمل
        </button>
        <div className="ms-auto flex gap-2">
          {dirty && !busy && (
            <button type="button" onClick={() => { setDraft(branch); setMsg(null); }}
              className="rounded-xl px-3 py-2 text-sm text-gray-500 hover:bg-gray-100">تراجع</button>
          )}
          <button type="button" onClick={save} disabled={!dirty || busy}
            className="rounded-xl bg-accent px-5 py-2 text-sm font-medium text-white shadow-sm transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-40">
            {busy ? "جارٍ الحفظ…" : "حفظ التغييرات"}
          </button>
        </div>
      </div>
      {hours && <HoursDialog branch={branch} siblings={siblings} onClose={() => setHours(false)} />}
    </li>
  );
}
