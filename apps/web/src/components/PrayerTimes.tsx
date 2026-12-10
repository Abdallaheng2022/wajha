"use client";

import { useEffect, useState } from "react";
import { nextPrayer, prayerDay } from "@/lib/prayer";

/** Today's prayer times at a mosque, computed on the device (no network), next prayer highlighted. */
export function PrayerTimes({ lat, lng }: { lat: number; lng: number }) {
  // Rendered only after the user opens a card, never on the server: reading the clock here is safe.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(t);
  }, []);
  const day = prayerDay(lat, lng, now);
  const next = nextPrayer(lat, lng, now);
  const h = Math.floor(next.minutes / 60), m = next.minutes % 60;

  return (
    <div className="border-t border-gray-100 p-3">
      <p className="mb-2 text-xs text-gray-500">
        {next.label} بعد <bdi dir="ltr">{h ? `${h}:${String(m).padStart(2, "0")}` : m}</bdi> {h ? "ساعة" : "دقيقة"}
      </p>
      <ol className="grid grid-cols-6 gap-1 text-center">
        {day.map((p) => (
          <li key={p.key}
            className={`rounded-lg px-0.5 py-1.5 ${p.key === next.key && p.at.getTime() === next.at.getTime() ? "bg-brand text-white" : "bg-gray-50 text-gray-700"}`}>
            <span className="block text-[11px]">{p.label}</span>
            <span dir="ltr" className="block text-sm font-semibold">{p.time}</span>
          </li>
        ))}
      </ol>
      <p className="mt-1.5 text-[11px] text-gray-400">أوقات تقريبية بطريقة رئاسة الشؤون الدينية التركية</p>
    </div>
  );
}
