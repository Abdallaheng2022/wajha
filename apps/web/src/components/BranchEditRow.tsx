"use client";

import { useState } from "react";
import { ApiClientError, updateMyBranch } from "@/lib/api-client";
import type { ManagedBranch } from "@/types/auth";

const STATUS = { active: "ظاهر", hidden: "مخفي", closed: "مغلق نهائياً" } as const;

type Props = { branch: ManagedBranch; canChangeStatus: boolean; onSaved: (b: ManagedBranch) => void };

export function BranchEditRow({ branch, canChangeStatus, onSaved }: Props) {
  const [draft, setDraft] = useState(branch);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const keys: (keyof ManagedBranch)[] = ["name", "address", "phone", "whatsapp", ...(canChangeStatus ? ["status" as const] : [])];
  const changes = Object.fromEntries(keys.filter((k) => draft[k] !== branch[k]).map((k) => [k, draft[k]]));
  const dirty = Object.keys(changes).length > 0;
  const field = (k: "name" | "address" | "phone" | "whatsapp", label: string, ltr = false) => (
    <label className="text-xs text-gray-600">
      {label}
      <input value={draft[k] ?? ""} dir={ltr ? "ltr" : undefined}
        onChange={(e) => setDraft({ ...draft, [k]: e.target.value })}
        className="mt-0.5 w-full rounded border px-2 py-1 text-sm text-gray-900" />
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

  return (
    <li className="space-y-2 rounded-lg border bg-white p-4">
      <p className="text-sm font-semibold text-brand">{branch.brand_name}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {field("name", "اسم الفرع")}
        {field("address", "العنوان")}
        {field("phone", "الهاتف", true)}
        {field("whatsapp", "واتساب", true)}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {canChangeStatus ? (
          <label className="text-xs text-gray-600">
            الحالة{" "}
            <select value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value as ManagedBranch["status"] })}
              className="rounded border px-2 py-1 text-sm text-gray-900">
              {Object.entries(STATUS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
        ) : (
          <span className="text-xs text-gray-500">الحالة: {STATUS[branch.status]}</span>
        )}
        <button type="button" onClick={save} disabled={!dirty || busy}
          className="ms-auto rounded bg-accent px-4 py-1.5 text-sm font-medium text-white disabled:opacity-40">
          {busy ? "جارٍ الحفظ…" : "حفظ"}
        </button>
      </div>
      {msg && <p role="status" className={`text-sm ${msg.ok ? "text-green-700" : "text-red-700"}`}>{msg.text}</p>}
    </li>
  );
}
