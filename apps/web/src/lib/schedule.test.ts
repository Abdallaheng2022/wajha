import { test } from "node:test";
import assert from "node:assert/strict";
import { emptySchedule, rowsToSchedule, scheduleToRows, validateSchedule } from "./schedule.ts";
import type { Schedule } from "../types/hours.ts";

const week = (f: (d: number) => { open: string; close: string }[]): Schedule =>
  ({ weekly: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, intervals: f(weekday) })), special: [] });

test("accepts normal, split, past-midnight and 24h days", () => {
  assert.deepEqual(validateSchedule(week(() => [{ open: "10:00", close: "02:00" }])), []);
  assert.deepEqual(validateSchedule(week(() => [{ open: "09:00", close: "13:00" }, { open: "16:00", close: "22:00" }])), []);
  assert.deepEqual(validateSchedule(week(() => [{ open: "00:00", close: "24:00" }])), []);
  assert.deepEqual(validateSchedule(week(() => [{ open: "10:00", close: "00:00" }])), []);
  assert.deepEqual(validateSchedule(emptySchedule()), []);
});

test("rejects overlaps, equal times, bad times and spill into next day", () => {
  assert.match(validateSchedule(week(() => [{ open: "09:00", close: "14:00" }, { open: "13:00", close: "20:00" }]))[0], /متداخلة/);
  assert.match(validateSchedule(week(() => [{ open: "10:00", close: "10:00" }]))[0], /يساوي/);
  assert.match(validateSchedule(week(() => [{ open: "25:00", close: "10:00" }]))[0], /غير صالح/);
  // Monday 20:00–03:00 then Tuesday opens 02:00 → clash.
  const s = week((d) => (d === 1 ? [{ open: "20:00", close: "03:00" }] : d === 2 ? [{ open: "02:00", close: "10:00" }] : []));
  assert.match(validateSchedule(s)[0], /الاثنين.*الثلاثاء/);
  // Saturday spill wraps to Sunday.
  const w = week((d) => (d === 6 ? [{ open: "20:00", close: "05:00" }] : d === 0 ? [{ open: "04:00", close: "10:00" }] : []));
  assert.match(validateSchedule(w)[0], /السبت.*الأحد/);
});

test("validates special days", () => {
  const s = { ...emptySchedule(), special: [{ date: "2027-03-20", intervals: [] }, { date: "2027-03-20", intervals: [] }, { date: "x", intervals: [] }] };
  const e = validateSchedule(s);
  assert.ok(e.some((m) => /مكرر/.test(m)) && e.some((m) => /غير صالح/.test(m)));
});

test("round-trips through DB rows; closed special day becomes an explicit row", () => {
  const s = week((d) => (d === 5 ? [] : [{ open: "16:00", close: "22:00" }, { open: "09:00", close: "13:00" }]));
  s.special = [{ date: "2027-03-20", intervals: [] }, { date: "2027-03-21", intervals: [{ open: "12:00", close: "18:00" }] }];
  const rows = scheduleToRows(s);
  assert.equal(rows.filter((r) => r.weekday === 5).length, 0);
  assert.deepEqual(rows.find((r) => r.special_date === "2027-03-20"), { weekday: null, special_date: "2027-03-20", open: null, close: null, is_closed: true });
  const back = rowsToSchedule(rows);
  assert.deepEqual(back.weekly[1].intervals.map((i) => i.open), ["09:00", "16:00"]);
  assert.deepEqual(back.special, s.special);
});
