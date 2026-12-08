import { Icon } from "@/components/ui/Icon";
import { MAX_INTERVALS } from "@/lib/schedule";
import type { Interval } from "@/types/hours";

type Props = { intervals: Interval[]; onChange: (v: Interval[]) => void; label: string };

const is24 = (v: Interval[]) => v.length === 1 && v[0].open === "00:00" && v[0].close === "24:00";
const timeCls = "rounded-lg border border-gray-200 bg-white px-2 py-1.5 text-sm tabular-nums focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand-100";

/** Open/closed switch plus up to MAX_INTERVALS time ranges. Empty list = closed. */
export function IntervalsEditor({ intervals, onChange, label }: Props) {
  const open = intervals.length > 0;
  const set = (k: number, p: Partial<Interval>) => onChange(intervals.map((x, i) => (i === k ? { ...x, ...p } : x)));
  const last = intervals.at(-1);

  return (
    <div className="flex flex-1 flex-wrap items-center gap-2">
      <button type="button" role="switch" aria-checked={open} aria-label={`${label}: ${open ? "مفتوح" : "مغلق"}`}
        onClick={() => onChange(open ? [] : [{ open: "09:00", close: "22:00" }])}
        className={`relative h-6 w-11 shrink-0 rounded-full transition ${open ? "bg-brand" : "bg-gray-300"}`}>
        <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${open ? "start-[1.375rem]" : "start-0.5"}`} />
      </button>

      {!open && <span className="text-sm text-gray-400">مغلق</span>}

      {open && is24(intervals) && (
        <span className="rounded-full bg-brand-50 px-3 py-1 text-sm font-medium text-brand">مفتوح 24 ساعة</span>
      )}

      {open && !is24(intervals) && intervals.map((iv, k) => (
        <span key={k} className="inline-flex items-center gap-1 rounded-xl bg-gray-50 p-1" dir="ltr">
          <input type="time" value={iv.open} aria-label={`${label}: فتح ${k + 1}`} onChange={(e) => set(k, { open: e.target.value })} className={timeCls} />
          <span className="text-gray-400">–</span>
          <input type="time" value={iv.close === "24:00" ? "00:00" : iv.close} aria-label={`${label}: إغلاق ${k + 1}`}
            onChange={(e) => set(k, { close: e.target.value })} className={timeCls} />
          {intervals.length > 1 && (
            <button type="button" aria-label={`حذف الفترة ${k + 1}`} onClick={() => onChange(intervals.filter((_, i) => i !== k))}
              className="rounded-md p-1 text-gray-400 hover:bg-white hover:text-red-600"><Icon name="x" className="size-4" /></button>
          )}
        </span>
      ))}

      {open && (
        <span className="flex gap-1">
          {!is24(intervals) && intervals.length < MAX_INTERVALS && (
            <button type="button" onClick={() => onChange([...intervals, { open: last?.close === "24:00" ? "12:00" : (last?.close ?? "12:00"), close: "23:00" }])}
              className="rounded-lg px-2 py-1 text-xs font-medium text-brand hover:bg-brand-50">+ فترة</button>
          )}
          <button type="button" onClick={() => onChange(is24(intervals) ? [{ open: "09:00", close: "22:00" }] : [{ open: "00:00", close: "24:00" }])}
            className="rounded-lg px-2 py-1 text-xs font-medium text-gray-500 hover:bg-gray-100">
            {is24(intervals) ? "تحديد ساعات" : "24 ساعة"}
          </button>
        </span>
      )}
    </div>
  );
}
