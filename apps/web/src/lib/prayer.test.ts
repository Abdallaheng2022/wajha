import { test } from "node:test";
import assert from "node:assert/strict";
import { nextPrayer, prayerDay } from "./prayer.ts";

const FATIH = [41.0165, 28.9638] as const;
const min = (hm: string) => { const [h, m] = hm.split(":").map(Number); return h * 60 + m; };

test("Istanbul times are within 3 minutes of the Diyanet calendar (10 Dec 2026)", () => {
  // Diyanet, İstanbul: İmsak 06:39, Güneş 08:13, Öğle 13:03, İkindi 15:23, Akşam 17:43, Yatsı 19:10
  const official = ["06:39", "08:13", "13:03", "15:23", "17:43", "19:10"];
  const got = prayerDay(...FATIH, new Date("2026-12-10T09:00:00Z")).map((p) => p.time);
  got.forEach((t, i) => assert.ok(Math.abs(min(t) - min(official[i])) <= 3, `${t} vs ${official[i]}`));
});

test("the Istanbul day is used, not the server's UTC day", () => {
  // 23:30 UTC on 9 Dec is already 02:30 on 10 Dec in Istanbul.
  const a = prayerDay(...FATIH, new Date("2026-12-09T23:30:00Z"))[0].time;
  const b = prayerDay(...FATIH, new Date("2026-12-10T09:00:00Z"))[0].time;
  assert.equal(a, b);
});

test("nextPrayer skips sunrise and wraps to tomorrow's fajr after isha", () => {
  const afterFajr = nextPrayer(...FATIH, new Date("2026-12-10T04:00:00Z")); // 07:00 Istanbul
  assert.equal(afterFajr.key, "dhuhr");
  const night = nextPrayer(...FATIH, new Date("2026-12-10T20:00:00Z")); // 23:00 Istanbul
  assert.equal(night.key, "fajr");
  assert.ok(night.minutes > 0 && night.minutes < 9 * 60);
});
