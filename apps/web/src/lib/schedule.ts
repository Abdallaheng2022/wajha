import type { DayHours, HoursRow, Interval, Schedule, SpecialDay } from "../types/hours.ts";

// Pure opening-hours rules, shared by the editor (live errors) and the API (authoritative check).
// Semantics match SQL is_open_at(): close <= open runs past midnight; "24:00" ends the day.

export const DAY_NAMES = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]; // Turkey: Monday first
export const MAX_INTERVALS = 3;
export const MAX_SPECIAL = 60;
export const OPEN_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
export const CLOSE_RE = /^(([01]\d|2[0-3]):[0-5]\d|24:00)$/;
export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const min = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
/** [start, end) in minutes from the day's midnight; end may exceed 1440 (past midnight). */
function span(i: Interval): [number, number] {
  const o = min(i.open), c = min(i.close);
  return [o, c <= o && c !== 1440 ? c + 1440 : c];
}

export const emptySchedule = (): Schedule => ({ weekly: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, intervals: [] })), special: [] });

function checkDay(label: string, intervals: Interval[], errors: string[]) {
  if (intervals.length > MAX_INTERVALS) errors.push(`${label}: الحد الأقصى ${MAX_INTERVALS} فترات`);
  const bad = intervals.find((i) => !OPEN_RE.test(i.open) || !CLOSE_RE.test(i.close));
  if (bad) return void errors.push(`${label}: وقت غير صالح`);
  if (intervals.some((i) => i.open === i.close)) return void errors.push(`${label}: وقت الفتح يساوي وقت الإغلاق`);
  const s = intervals.map(span).sort((a, b) => a[0] - b[0]);
  if (s.some((x, k) => k > 0 && x[0] < s[k - 1][1])) errors.push(`${label}: الفترات متداخلة`);
}

/** Arabic error messages; empty array = valid. */
export function validateSchedule(s: Schedule): string[] {
  const errors: string[] = [];
  const days = new Map(s.weekly.map((d) => [d.weekday, d.intervals]));
  if (s.weekly.length !== 7 || days.size !== 7 || ![...days.keys()].every((d) => d >= 0 && d <= 6)) return ["يجب تحديد الأيام السبعة"];
  for (const d of WEEK_ORDER) checkDay(DAY_NAMES[d], days.get(d)!, errors);
  if (errors.length) return errors;
  // A past-midnight interval must end before the next day opens.
  for (const d of WEEK_ORDER) {
    const late = Math.max(0, ...days.get(d)!.map((i) => span(i)[1] - 1440));
    const next = (d + 1) % 7;
    const first = Math.min(...days.get(next)!.map((i) => span(i)[0]));
    if (late > 0 && first < late) errors.push(`${DAY_NAMES[d]}: الدوام بعد منتصف الليل يتداخل مع ${DAY_NAMES[next]}`);
  }
  if (s.special.length > MAX_SPECIAL) errors.push(`الحد الأقصى ${MAX_SPECIAL} يوماً خاصاً`);
  const seen = new Set<string>();
  for (const sp of s.special) {
    if (!DATE_RE.test(sp.date) || Number.isNaN(Date.parse(sp.date))) { errors.push("تاريخ يوم خاص غير صالح"); continue; }
    if (seen.has(sp.date)) errors.push(`${sp.date}: التاريخ مكرر`);
    seen.add(sp.date);
    checkDay(sp.date, sp.intervals, errors);
  }
  return errors;
}

/** Schedule → opening_hours rows. Closed weekdays have no rows; closed special days need an explicit row to override. */
export function scheduleToRows(s: Schedule): HoursRow[] {
  const iv = (weekday: number | null, special_date: string | null, list: Interval[]): HoursRow[] =>
    list.length ? list.map((i) => ({ weekday, special_date, open: i.open, close: i.close, is_closed: false }))
      : special_date ? [{ weekday, special_date, open: null, close: null, is_closed: true }] : [];
  return [...s.weekly.flatMap((d) => iv(d.weekday, null, d.intervals)), ...s.special.flatMap((d) => iv(null, d.date, d.intervals))];
}

export function rowsToSchedule(rows: HoursRow[]): Schedule {
  const s = emptySchedule();
  const special = new Map<string, SpecialDay>();
  const sortIv = (a: Interval, b: Interval) => a.open.localeCompare(b.open);
  for (const r of rows) {
    const i = !r.is_closed && r.open && r.close ? [{ open: r.open, close: r.close }] : [];
    if (r.special_date) {
      const d = special.get(r.special_date) ?? { date: r.special_date, intervals: [] };
      d.intervals.push(...i);
      special.set(r.special_date, d);
    } else if (r.weekday != null) s.weekly[r.weekday].intervals.push(...i);
  }
  s.weekly.forEach((d: DayHours) => d.intervals.sort(sortIv));
  s.special = [...special.values()].sort((a, b) => a.date.localeCompare(b.date));
  s.special.forEach((d) => d.intervals.sort(sortIv));
  return s;
}
