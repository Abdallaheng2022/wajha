import { IntervalsEditor } from "@/components/hours/IntervalsEditor";
import { Icon } from "@/components/ui/Icon";
import { MAX_SPECIAL } from "@/lib/schedule";
import type { SpecialDay } from "@/types/hours";

type Props = { special: SpecialDay[]; onChange: (s: SpecialDay[]) => void };

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" }); // YYYY-MM-DD

/** Date overrides (bayram, Ramadan); they win over the weekly hours on that date. */
export function SpecialDaysEditor({ special, onChange }: Props) {
  const set = (k: number, p: Partial<SpecialDay>) => onChange(special.map((x, i) => (i === k ? { ...x, ...p } : x)));

  return (
    <div className="space-y-2">
      {special.length === 0 && (
        <p className="rounded-xl bg-gray-50 px-3 py-3 text-sm text-gray-500">
          لا توجد أيام خاصة. أضف الأعياد أو ساعات رمضان، وستُعرض بدل الساعات المعتادة في ذلك اليوم.
        </p>
      )}
      <ul className="divide-y divide-gray-100">
        {special.map((s, k) => (
          <li key={k} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
            <input type="date" value={s.date} min={today()} aria-label="التاريخ" dir="ltr"
              onChange={(e) => set(k, { date: e.target.value })}
              className="w-36 rounded-lg border border-gray-200 px-2 py-1.5 text-sm focus:border-brand focus:outline-none" />
            <IntervalsEditor label={s.date} intervals={s.intervals} onChange={(v) => set(k, { intervals: v })} />
            <button type="button" aria-label={`حذف ${s.date}`} onClick={() => onChange(special.filter((_, i) => i !== k))}
              className="ms-auto rounded-lg p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-600">
              <Icon name="trash" className="size-4" />
            </button>
          </li>
        ))}
      </ul>
      {special.length < MAX_SPECIAL && (
        <button type="button" onClick={() => onChange([...special, { date: today(), intervals: [] }])}
          className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-gray-300 px-3 py-2 text-sm text-gray-600 hover:border-brand hover:text-brand">
          <Icon name="calendar" className="size-4" /> إضافة يوم خاص
        </button>
      )}
    </div>
  );
}
