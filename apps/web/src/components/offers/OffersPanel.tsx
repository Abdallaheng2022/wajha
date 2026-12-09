"use client";

import { useCallback, useEffect, useState } from "react";
import { OfferCard } from "@/components/offers/OfferCard";
import { OfferForm } from "@/components/offers/OfferForm";
import { Icon } from "@/components/ui/Icon";
import { ApiClientError, createOffer, deleteOffer, listOffers, updateOffer } from "@/lib/api-client";
import type { ManagedBranch } from "@/types/auth";
import type { Offer, OfferInput } from "@/types/offer";

type Props = { brands: { id: string; name: string }[]; branches: ManagedBranch[] };

export function OffersPanel({ brands, branches }: Props) {
  const [brandId, setBrandId] = useState(brands[0]?.id ?? "");
  const [offers, setOffers] = useState<Offer[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [editing, setEditing] = useState<Offer | "new" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    listOffers(brandId).then((r) => { setOffers(r.data); setLoadError(false); }).catch(() => setLoadError(true));
  }, [brandId]);
  useEffect(() => { load(); }, [load]);

  async function act(fn: () => Promise<unknown>, after?: () => void) {
    setBusy(true);
    setError(null);
    try { await fn(); after?.(); load(); } catch (e) { setError(e instanceof ApiClientError ? e.message : "تعذّر الحفظ"); } finally { setBusy(false); }
  }
  const save = (o: OfferInput) =>
    act(() => (editing === "new" ? createOffer(brandId, o) : updateOffer((editing as Offer).id, o)), () => setEditing(null));
  // "End now" keeps the record (unlike delete), so a past offer stays visible as history.
  const end = (o: Offer) => {
    const now = new Date().toISOString();
    return act(() => updateOffer(o.id, o.state === "scheduled" ? { starts_at: new Date(Date.now() - 60_000).toISOString(), ends_at: now } : { ends_at: now }));
  };
  const brandBranches = branches.filter((b) => b.brand_id === brandId);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        {brands.length > 1 && (
          <select value={brandId} aria-label="العلامة" onChange={(e) => { setBrandId(e.target.value); setOffers(null); setEditing(null); }}
            className="rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm">
            {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        )}
        <p className="text-sm text-gray-500">العرض الساري يظهر على بطاقة الفرع في نتائج البحث.</p>
        {editing === null && (
          <button type="button" onClick={() => { setEditing("new"); setError(null); }}
            className="ms-auto inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2.5 text-sm font-medium text-white shadow-sm hover:brightness-95">
            <Icon name="plus" className="size-4" /> عرض جديد
          </button>
        )}
      </div>

      {editing && <OfferForm key={editing === "new" ? "new" : editing.id} offer={editing === "new" ? undefined : editing}
        branches={brandBranches} busy={busy} error={error} onSubmit={save} onCancel={() => setEditing(null)} />}
      {!editing && error && <p role="alert" className="text-sm text-red-700">{error}</p>}

      {loadError && (
        <div role="alert" className="rounded-2xl bg-white p-6 text-center">
          <p className="text-red-700">تعذّر تحميل العروض</p>
          <button type="button" onClick={() => { setLoadError(false); load(); }} className="mt-2 rounded-xl bg-brand px-4 py-2 text-sm text-white">إعادة المحاولة</button>
        </div>
      )}
      {!offers && !loadError && <div role="status" aria-label="جارٍ التحميل" className="space-y-3">{[0, 1].map((i) => <div key={i} className="skeleton h-28 rounded-2xl" />)}</div>}
      {offers?.length === 0 && !editing && (
        <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-10 text-center">
          <Icon name="tag" className="mx-auto size-10 text-gray-300" />
          <p className="mt-3 font-medium text-gray-700">لا توجد عروض بعد</p>
          <p className="mt-1 text-sm text-gray-500">أضف عرضاً ليظهر للزبائن القريبين على الخريطة.</p>
        </div>
      )}
      {offers && offers.length > 0 && (
        <ul className="space-y-3">
          {offers.map((o) => (
            <OfferCard key={o.id} offer={o} branches={brandBranches} busy={busy}
              onEdit={() => { setEditing(o); setError(null); window.scrollTo({ top: 0, behavior: "smooth" }); }}
              onEnd={() => end(o)} onDelete={() => act(() => deleteOffer(o.id))} />
          ))}
        </ul>
      )}
    </section>
  );
}
