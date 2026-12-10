"use client";

import { useEffect, useState } from "react";
import { SpecialDaysEditor } from "@/components/hours/SpecialDaysEditor";
import { WeeklyHoursEditor } from "@/components/hours/WeeklyHoursEditor";
import { Icon } from "@/components/ui/Icon";
import { ApiClientError, getBranchHours, saveBranchHours } from "@/lib/api-client";
import { validateSchedule } from "@/lib/schedule";
import type { ManagedBranch } from "@/types/auth";
import type { Schedule } from "@/types/hours";

/** `preselect`: sibling ids ticked from the start (bulk edit applies to all selected). */
type Props = { branch: ManagedBranch; siblings: ManagedBranch[]; preselect?: string[]; onClose: () => void };

export function HoursDialog({ branch, siblings, preselect, onClose }: Props) {
  const [s, setS] = useState<Schedule | null>(null);
  const [saved, setSaved] = useState("");
  const [applyTo, setApplyTo] = useState<string[]>(preselect ?? []);
  const [state, setState] = useState<"loading" | "error" | "idle" | "saving" | "done">("loading");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    getBranchHours(branch.id)
      .then((r) => { setS(r.data); setSaved(JSON.stringify(r.data)); setState("idle"); })
      .catch(() => setState("error"));
  }, [branch.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const errors = s ? validateSchedule(s) : [];
  const dirty = !!s && (JSON.stringify(s) !== saved || applyTo.length > 0);
  const update = (p: Partial<Schedule>) => { setS({ ...s!, ...p }); setState("idle"); };

  async function save() {
    setState("saving");
    try {
      const { data } = await saveBranchHours(branch.id, s!, applyTo);
      setS(data.schedule); setSaved(JSON.stringify(data.schedule)); setApplyTo([]);
      setMsg(data.updated > 1 ? `تم الحفظ على ${data.updated} فروع` : "تم الحفظ");
      setState("done");
    } catch (e) {
      setMsg(e instanceof ApiClientError ? e.message : "تعذّر الحفظ");
      setState("error");
    }
  }

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center bg-gray-900/40 p-0 sm:items-center sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-labelledby="hours-title" onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-2xl flex-col rounded-t-3xl bg-white shadow-xl sm:rounded-3xl">
        <header className="flex items-start justify-between gap-3 border-b border-gray-100 px-5 py-4">
          <div>
            <h2 id="hours-title" className="text-lg font-bold text-brand-900">ساعات العمل</h2>
            <p className="text-sm text-gray-500">{branch.name ?? "فرع"} · {branch.brand_name} · بتوقيت إسطنبول</p>
          </div>
          <button type="button" onClick={onClose} aria-label="إغلاق" className="rounded-full p-2 text-gray-400 hover:bg-gray-100">
            <Icon name="x" className="size-5" />
          </button>
        </header>

        <div className="scroll-thin flex-1 space-y-6 overflow-y-auto px-5 py-4">
          {state === "loading" && !s && <div role="status" aria-label="جارٍ التحميل" className="space-y-2">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-10 rounded-xl" />)}</div>}
          {state === "error" && !s && <p role="alert" className="text-sm text-red-700">تعذّر تحميل الساعات. أغلق النافذة وحاول مجدداً.</p>}
          {s && (
            <>
              <section>
                <h3 className="mb-1 text-sm font-semibold text-gray-700">الأسبوع</h3>
                <p className="mb-2 text-xs text-gray-500">إذا كان الإغلاق بعد منتصف الليل (مثلاً <bdi dir="ltr">10:00 – 02:00</bdi>) فاكتبه كما هو.</p>
                <WeeklyHoursEditor weekly={s.weekly} onChange={(weekly) => update({ weekly })} />
              </section>
              <section>
                <h3 className="mb-2 text-sm font-semibold text-gray-700">أيام خاصة</h3>
                <SpecialDaysEditor special={s.special} onChange={(special) => update({ special })} />
              </section>
              {siblings.length > 0 && (
                <section>
                  <h3 className="mb-2 text-sm font-semibold text-gray-700">تطبيق نفس الساعات على فروع أخرى</h3>
                  <div className="flex flex-wrap gap-2">
                    {siblings.map((b) => {
                      const on = applyTo.includes(b.id);
                      return (
                        <button key={b.id} type="button" aria-pressed={on}
                          onClick={() => setApplyTo(on ? applyTo.filter((x) => x !== b.id) : [...applyTo, b.id])}
                          className={`rounded-full border px-3 py-1.5 text-sm transition ${on ? "border-brand bg-brand text-white" : "border-gray-200 text-gray-700 hover:bg-gray-50"}`}>
                          {on && "✓ "}{b.name ?? b.address ?? "فرع"}
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}
            </>
          )}
        </div>

        <footer className="flex flex-wrap items-center gap-3 border-t border-gray-100 px-5 py-3">
          {errors.length > 0 && <p role="alert" className="flex items-center gap-1.5 text-sm text-red-700"><Icon name="alert" className="size-4 shrink-0" />{errors[0]}</p>}
          {errors.length === 0 && (state === "done" || (state === "error" && s)) && (
            <p role="status" className={`flex items-center gap-1.5 text-sm ${state === "done" ? "text-green-700" : "text-red-700"}`}>
              {state === "done" && <Icon name="check" className="size-4" />}{msg}
            </p>
          )}
          <button type="button" onClick={save} disabled={!dirty || errors.length > 0 || state === "saving"}
            className="ms-auto rounded-xl bg-accent px-5 py-2.5 text-sm font-medium text-white shadow-sm hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-40">
            {state === "saving" ? "جارٍ الحفظ…" : applyTo.length ? `حفظ على ${applyTo.length + 1} فروع` : "حفظ الساعات"}
          </button>
        </footer>
      </div>
    </div>
  );
}
