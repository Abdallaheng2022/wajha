import { CalculationMethod, Coordinates, PrayerTimes } from "adhan";

export type PrayerKey = "fajr" | "sunrise" | "dhuhr" | "asr" | "maghrib" | "isha";
export type Prayer = { key: PrayerKey; label: string; time: string; at: Date };

const LABELS: Record<PrayerKey, string> = {
  fajr: "الفجر", sunrise: "الشروق", dhuhr: "الظهر", asr: "العصر", maghrib: "المغرب", isha: "العشاء",
};
const KEYS = Object.keys(LABELS) as PrayerKey[];
const hhmm = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Europe/Istanbul" });
const ymd = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" });

/** Istanbul calendar day of `now`, as a local Date at noon (adhan reads only y/m/d). */
function istanbulDay(now: Date, addDays = 0): Date {
  const [y, m, d] = ymd.format(now).split("-").map(Number);
  return new Date(y, m - 1, d + addDays, 12);
}

/**
 * Pure, offline: prayer times at a point (Diyanet / Turkey method, as mosques in Istanbul follow),
 * shown in Istanbul time. Within about two minutes of the official Diyanet calendar.
 */
export function prayerDay(lat: number, lng: number, now: Date, addDays = 0): Prayer[] {
  const p = new PrayerTimes(new Coordinates(lat, lng), istanbulDay(now, addDays), CalculationMethod.Turkey());
  return KEYS.map((key) => ({ key, label: LABELS[key], time: hhmm.format(p[key]), at: p[key] }));
}

/** Next prayer after `now` (sunrise is not a prayer); after isha it is tomorrow's fajr. */
export function nextPrayer(lat: number, lng: number, now: Date): Prayer & { minutes: number } {
  const next = prayerDay(lat, lng, now).find((p) => p.key !== "sunrise" && p.at > now)
    ?? prayerDay(lat, lng, now, 1)[0];
  return { ...next, minutes: Math.ceil((next.at.getTime() - now.getTime()) / 60_000) };
}
