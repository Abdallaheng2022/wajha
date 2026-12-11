"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { LocalityChips } from "@/components/LocalityChips";
import { ResultList } from "@/components/ResultList";
import { SearchBox } from "@/components/SearchBox";
import { Logo } from "@/components/ui/Logo";
import { ApiClientError, searchBranches, searchLocalities, trackEvent } from "@/lib/api-client";
import type { BranchHit } from "@/types/branch";
import type { Locality } from "@/types/locality";

const BranchMap = dynamic(() => import("@/components/BranchMap"), {
  ssr: false,
  loading: () => <div className="size-full bg-[#eef0f2]" />,
});

type Pos = { lat: number; lng: number };

export function SearchApp() {
  const [q, setQ] = useState("");
  const [openNow, setOpenNow] = useState(false);
  const [pos, setPos] = useState<Pos | null>(null);
  const [locating, setLocating] = useState(false);
  // Browser accuracy in metres (desktop Wi-Fi/IP guesses are often off by hundreds of metres).
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [results, setResults] = useState<BranchHit[] | null>(null);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(true); // mobile bottom sheet
  const reqId = useRef(0);
  // Without GPS, search around what the user is looking at (the map centre), not all of Istanbul.
  const view = useRef<Pos>({ lat: 41.0082, lng: 28.9784 });
  const [moved, setMoved] = useState(false);
  const [places, setPlaces] = useState<Locality[]>([]);

  const search = useCallback(async (query: string, p: Pos | null, open: boolean) => {
    const id = ++reqId.current; // ignore out-of-order responses while typing
    if (!query.trim()) { setResults(null); setError(null); setPlaces([]); return; }
    searchLocalities(query).then((r) => id === reqId.current && setPlaces(r.data), () => setPlaces([]));
    setLoading(true);
    setError(null);
    try {
      const at = p ?? view.current;
      const res = await searchBranches({ q: query, lat: at.lat, lng: at.lng, openNow: open });
      if (id !== reqId.current) return;
      setMoved(false);
      // Distance from the map centre is not "distance from you": only show it with real GPS.
      setResults(p ? res.data : res.data.map((b) => ({ ...b, distance_m: null })));
      setTotal(res.meta.total);
      setSelected(null);
      setSheetOpen(true);
    } catch (e) {
      if (id === reqId.current) setError(e instanceof ApiClientError ? e.message : "تعذّر البحث، تحقق من الاتصال");
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, []);

  // Shareable links: /?q=شاورما opens with that search.
  useEffect(() => {
    const initial = new URLSearchParams(location.search).get("q");
    if (initial) setQ(initial); // eslint-disable-line react-hooks/set-state-in-effect
  }, []);

  // Search as you type (debounced).
  useEffect(() => {
    const t = setTimeout(() => search(q, pos, openNow), 350);
    return () => clearTimeout(t);
  }, [q, pos, openNow, search]);

  // Location is asked only on the user's tap (explicit consent, KVKK); never stored server-side.
  const locate = () => {
    if (pos) { setPos(null); setAccuracy(null); return; }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (g) => { setPos({ lat: g.coords.latitude, lng: g.coords.longitude }); setAccuracy(Math.round(g.coords.accuracy)); setLocating(false); },
      () => { setError("تعذّر تحديد موقعك. اسمح للمتصفح بالوصول للموقع أو ابحث بدونه."); setLocating(false); },
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  };

  const select = (id: string) => { setSelected(id); setSheetOpen(true); trackEvent("view", id); };
  const pick = (c: string) => setQ(c);
  // A chosen neighbourhood replaces the browser's guess; the dot can then be dragged to the exact street.
  const pickPlace = (l: Locality) => { setPos({ lat: l.lat, lng: l.lng }); setAccuracy(0); setResults(null); setQ(""); };

  return (
    <main className="relative h-dvh overflow-hidden">
      <div className="absolute inset-0">
        <BranchMap branches={results ?? []} selectedId={selected} userPos={pos} onSelect={select}
          onViewChange={(c) => { view.current = c; setMoved(true); }}
          onUserMove={(c) => { setPos(c); setAccuracy(0); }} />
      </div>
      {pos && accuracy != null && accuracy > 100 && (
        <div role="status" className="absolute top-4 left-1/2 z-20 flex w-[min(92vw,26rem)] -translate-x-1/2 items-center gap-2 rounded-2xl bg-white p-3 text-sm text-gray-700 shadow-lg ring-1 ring-amber-200 md:ms-52">
          <span className="flex-1">
            موقعك تقريبي (± <bdi dir="ltr">{accuracy >= 1000 ? `${(accuracy / 1000).toFixed(1)} km` : `${accuracy} m`}</bdi>).
            اسحب النقطة الزرقاء إلى مكانك، أو حرّك الخريطة إليه واضغط:
          </span>
          <button type="button" onClick={() => { setPos({ ...view.current }); setAccuracy(0); }}
            className="shrink-0 rounded-xl bg-brand px-3 py-2 font-medium text-white hover:bg-brand-600">موقعي هنا</button>
        </div>
      )}
      {moved && !pos && q.trim() && !accuracy && (
        <button type="button" onClick={() => search(q, null, openNow)}
          className="absolute top-4 left-1/2 z-10 -translate-x-1/2 rounded-full bg-white px-4 py-2 text-sm font-medium text-brand shadow-lg ring-1 ring-gray-200 hover:bg-brand-50 md:ms-52">
          ابحث في هذه المنطقة
        </button>
      )}

      {/* Desktop: floating side panel. Mobile: bottom sheet. */}
      <aside
        className={`absolute z-10 flex flex-col bg-white shadow-2xl
          max-md:inset-x-0 max-md:bottom-0 max-md:rounded-t-3xl max-md:transition-[max-height] max-md:duration-300
          ${sheetOpen ? "max-md:max-h-[72dvh]" : "max-md:max-h-[11.5rem]"}
          md:start-4 md:top-4 md:bottom-4 md:w-[400px] md:rounded-3xl`}>
        <button type="button" onClick={() => setSheetOpen((v) => !v)} aria-label={sheetOpen ? "تصغير القائمة" : "توسيع القائمة"}
          className="mx-auto mt-2 h-1.5 w-12 shrink-0 rounded-full bg-gray-300 md:hidden" />
        <div className="shrink-0 border-b border-gray-100 p-4 pb-3 max-md:pt-2">
          <div className="mb-3 flex items-center justify-between max-md:hidden">
            <Logo />
            <Link href="/login" className="text-xs font-medium text-gray-500 hover:text-brand">لأصحاب العلامات</Link>
          </div>
          <SearchBox
            q={q} onQChange={setQ} onSubmit={() => search(q, pos, openNow)} onFocus={() => setSheetOpen(true)}
            hasLocation={!!pos} locating={locating} onLocate={locate}
            openNow={openNow} onOpenNowChange={setOpenNow}
          />
        </div>
        <div className="scroll-thin min-h-0 flex-1 overflow-y-auto bg-gray-50/60">
          <LocalityChips items={places} onPick={pickPlace} />
          <ResultList query={q} results={results} total={total} loading={loading} error={error}
            selectedId={selected} onSelect={select} onPick={pick} onRetry={() => search(q, pos, openNow)} />
        </div>
      </aside>
    </main>
  );
}
