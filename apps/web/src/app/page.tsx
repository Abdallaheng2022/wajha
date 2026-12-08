"use client";

import dynamic from "next/dynamic";
import { useCallback, useState } from "react";
import type { BranchHit } from "@/lib/search";

const BranchMap = dynamic(() => import("@/components/BranchMap"), { ssr: false });

type Pos = { lat: number; lng: number };

function track(type: "view" | "call" | "directions" | "whatsapp", branch_id: string) {
  const body = JSON.stringify({ type, branch_id });
  if (!navigator.sendBeacon?.("/api/events", new Blob([body], { type: "application/json" })))
    fetch("/api/events", { method: "POST", body, headers: { "content-type": "application/json" } });
}

function fmtDistance(m: number | null) {
  if (m == null) return null;
  return m < 1000 ? `${Math.round(m)} م` : `${(m / 1000).toFixed(1)} كم`;
}

function OpenBadge({ b }: { b: BranchHit }) {
  if (!b.open_now) return <span className="text-gray-500">مغلق الآن</span>;
  if (b.minutes_to_close != null && b.minutes_to_close <= 60)
    return <span className="font-medium text-amber-600">يغلق بعد {b.minutes_to_close} دقيقة</span>;
  return <span className="font-medium text-green-700">مفتوح الآن</span>;
}

export default function Home() {
  const [q, setQ] = useState("");
  const [openNow, setOpenNow] = useState(false);
  const [pos, setPos] = useState<Pos | null>(null);
  const [results, setResults] = useState<BranchHit[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

  const search = useCallback(
    async (query: string, p: Pos | null, open: boolean) => {
      if (!query.trim()) return;
      setLoading(true);
      const params = new URLSearchParams({ q: query, lang: "ar" });
      if (p) { params.set("lat", String(p.lat)); params.set("lng", String(p.lng)); }
      if (open) params.set("open_now", "1");
      const res = await fetch(`/api/search?${params}`);
      const data = res.ok ? await res.json() : { results: [] };
      setResults(data.results);
      setSelected(null);
      setLoading(false);
    },
    [],
  );

  // Location is asked only on the user's tap (explicit consent, KVKK); never stored server-side.
  const locate = () =>
    navigator.geolocation.getCurrentPosition(
      (g) => {
        const p = { lat: g.coords.latitude, lng: g.coords.longitude };
        setPos(p);
        if (q) search(q, p, openNow);
      },
      () => alert("تعذّر تحديد موقعك. يمكنك البحث بدونه."),
      { enableHighAccuracy: true, timeout: 10_000 },
    );

  const select = (id: string) => { setSelected(id); track("view", id); };

  return (
    <main className="flex h-dvh flex-col md:flex-row">
      <aside className="z-10 flex max-h-[55dvh] flex-col bg-white shadow-lg md:max-h-none md:w-[420px]">
        <header className="bg-brand px-4 pb-4 pt-3 text-white">
          <h1 className="mb-3 text-xl font-bold">وِجهة <span className="text-sm font-normal opacity-70">· Wajha</span></h1>
          <form onSubmit={(e) => { e.preventDefault(); search(q, pos, openNow); }} className="flex gap-2">
            <input
              value={q} onChange={(e) => setQ(e.target.value)} autoFocus
              placeholder="شاورما، كنافة، صيدلية، eczane…"
              className="min-w-0 flex-1 rounded-lg px-3 py-2 text-gray-900 outline-none focus:ring-2 focus:ring-accent"
            />
            <button className="rounded-lg bg-accent px-4 font-medium">بحث</button>
          </form>
          <div className="mt-3 flex items-center gap-3 text-sm">
            <button type="button" onClick={locate} className="rounded-full border border-white/40 px-3 py-1 hover:bg-white/10">
              {pos ? "📍 موقعك مفعّل" : "📍 استخدم موقعي"}
            </button>
            <label className="flex cursor-pointer items-center gap-1.5">
              <input type="checkbox" checked={openNow}
                onChange={(e) => { setOpenNow(e.target.checked); if (q) search(q, pos, e.target.checked); }} />
              مفتوح الآن فقط
            </label>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto">
          {loading && <p className="p-4 text-gray-500">جارٍ البحث…</p>}
          {!loading && results?.length === 0 && (
            <p className="p-4 text-gray-500">لا نتائج. جرّب كلمة أخرى أو اكتبها بالتركية.</p>
          )}
          {!loading && results && results.length > 0 && (
            <p className="px-4 pt-3 text-sm text-gray-500">
              {results.length} فرعًا · {results.filter((r) => r.open_now).length} مفتوح الآن
            </p>
          )}
          <ul>
            {results?.map((b) => (
              <li key={b.id}
                className={`cursor-pointer border-b px-4 py-3 hover:bg-gray-50 ${selected === b.id ? "bg-amber-50" : ""}`}
                onClick={() => select(b.id)}>
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="font-semibold">
                    {b.brand_name}
                    {b.verified && <span title="بيانات من العلامة نفسها" className="ms-1 text-sm text-green-600">✓ موثّق</span>}
                  </h2>
                  <span className="shrink-0 text-sm text-gray-500" dir="ltr">{fmtDistance(b.distance_m)}</span>
                </div>
                <p className="text-sm text-gray-600">{b.name} · {b.address}</p>
                <p className="mt-1 text-sm"><OpenBadge b={b} /></p>
                {selected === b.id && (
                  <div className="mt-2 flex gap-2 text-sm">
                    {b.phone && (
                      <a href={`tel:${b.phone.replace(/\s/g, "")}`} onClick={() => track("call", b.id)}
                        className="rounded bg-brand px-3 py-1.5 text-white">اتصال</a>
                    )}
                    {b.whatsapp && (
                      <a href={`https://wa.me/${b.whatsapp.replace(/\D/g, "")}`} target="_blank" rel="noopener"
                        onClick={() => track("whatsapp", b.id)} className="rounded bg-green-600 px-3 py-1.5 text-white">واتساب</a>
                    )}
                    <a href={`geo:${b.lat},${b.lng}?q=${b.lat},${b.lng}`} onClick={() => track("directions", b.id)}
                      className="rounded border border-brand px-3 py-1.5 text-brand">اتجاهات</a>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      </aside>

      <section className="relative flex-1">
        <BranchMap branches={results ?? []} selectedId={selected} userPos={pos} onSelect={select} />
      </section>
    </main>
  );
}
