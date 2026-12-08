"use client";

import dynamic from "next/dynamic";
import { useCallback, useState } from "react";
import { ResultList } from "@/components/ResultList";
import { SearchHeader } from "@/components/SearchHeader";
import { ApiClientError, searchBranches, trackEvent } from "@/lib/api-client";
import type { BranchHit } from "@/types/branch";

const BranchMap = dynamic(() => import("@/components/BranchMap"), { ssr: false });

type Pos = { lat: number; lng: number };

export function SearchApp() {
  const [q, setQ] = useState("");
  const [openNow, setOpenNow] = useState(false);
  const [pos, setPos] = useState<Pos | null>(null);
  const [results, setResults] = useState<BranchHit[] | null>(null);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);

  const search = useCallback(async (query: string, p: Pos | null, open: boolean) => {
    if (!query.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await searchBranches({ q: query, lat: p?.lat, lng: p?.lng, openNow: open });
      setResults(res.data);
      setTotal(res.meta.total);
      setSelected(null);
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : "تعذّر البحث، حاول مرة أخرى");
    } finally {
      setLoading(false);
    }
  }, []);

  // Location is asked only on the user's tap (explicit consent, KVKK); never stored server-side.
  const locate = () =>
    navigator.geolocation.getCurrentPosition(
      (g) => {
        const p = { lat: g.coords.latitude, lng: g.coords.longitude };
        setPos(p);
        if (q) search(q, p, openNow);
      },
      () => setError("تعذّر تحديد موقعك. يمكنك البحث بدونه."),
      { enableHighAccuracy: true, timeout: 10_000 },
    );

  const select = (id: string) => { setSelected(id); trackEvent("view", id); };

  return (
    <main className="flex h-dvh flex-col md:flex-row">
      <aside className="z-10 flex max-h-[55dvh] flex-col bg-white shadow-lg md:max-h-none md:w-[420px]">
        <SearchHeader
          q={q} onQChange={setQ} onSubmit={() => search(q, pos, openNow)}
          hasLocation={!!pos} onLocate={locate}
          openNow={openNow} onOpenNowChange={(v) => { setOpenNow(v); if (q) search(q, pos, v); }}
        />
        <div className="flex-1 overflow-y-auto">
          <ResultList results={results} total={total} loading={loading} error={error}
            selectedId={selected} onSelect={select} />
        </div>
      </aside>
      <section className="relative flex-1" aria-label="الخريطة">
        <BranchMap branches={results ?? []} selectedId={selected} userPos={pos} onSelect={select} />
      </section>
    </main>
  );
}
