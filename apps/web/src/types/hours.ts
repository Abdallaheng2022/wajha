/** "HH:MM"; close may be "24:00" (end of day). close <= open means the interval runs past midnight. */
export type Interval = { open: string; close: string };
/** weekday 0=Sunday..6. No intervals = closed that day. */
export type DayHours = { weekday: number; intervals: Interval[] };
/** Overrides the weekday on that date (Ramadan, bayram). No intervals = closed. */
export type SpecialDay = { date: string; intervals: Interval[] };
export type Schedule = { weekly: DayHours[]; special: SpecialDay[] };
export type HoursRow = { weekday: number | null; special_date: string | null; open: string | null; close: string | null; is_closed: boolean };
