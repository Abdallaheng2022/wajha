import { IntervalsEditor } from "@/components/hours/IntervalsEditor";
import { Icon } from "@/components/ui/Icon";
import { DAY_NAMES, WEEK_ORDER } from "@/lib/schedule";
import type { DayHours } from "@/types/hours";

type Props = { weekly: DayHours[]; onChange: (w: DayHours[]) => void };

export function WeeklyHoursEditor({ weekly, onChange }: Props) {
  const byDay = (d: number) => weekly.find((x) => x.weekday === d)!;
  const set = (d: number, intervals: DayHours["intervals"]) =>
    onChange(weekly.map((x) => (x.weekday === d ? { ...x, intervals } : x)));
  const copyToAll = (d: number) => onChange(weekly.map((x) => ({ ...x, intervals: byDay(d).intervals.map((i) => ({ ...i })) })));

  return (
    <ul className="divide-y divide-gray-100">
      {WEEK_ORDER.map((d) => (
        <li key={d} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
          <span className="w-20 shrink-0 text-sm font-medium text-gray-800">{DAY_NAMES[d]}</span>
          <IntervalsEditor label={DAY_NAMES[d]} intervals={byDay(d).intervals} onChange={(v) => set(d, v)} />
          <button type="button" onClick={() => copyToAll(d)} title="نسخ إلى كل الأيام" aria-label={`نسخ ساعات ${DAY_NAMES[d]} إلى كل الأيام`}
            className="ms-auto rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-brand">
            <Icon name="copy" className="size-4" />
          </button>
        </li>
      ))}
    </ul>
  );
}
