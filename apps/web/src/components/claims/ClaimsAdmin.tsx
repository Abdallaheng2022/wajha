"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ClaimCard } from "@/components/claims/ClaimCard";
import { Logo } from "@/components/ui/Logo";
import { Tabs } from "@/components/ui/Tabs";
import { ApiClientError, listClaims } from "@/lib/api-client";
import type { BrandClaim, ClaimStatus } from "@/types/claim";

const TABS = [["pending", "قيد المراجعة", "clock"], ["approved", "مقبولة", "check"], ["rejected", "مرفوضة", "x"]] as const;

/** Admin review of "claim your brand" requests. */
export function ClaimsAdmin() {
  const [status, setStatus] = useState<ClaimStatus>("pending");
  const [items, setItems] = useState<BrandClaim[] | null>(null);
  const [error, setError] = useState(false);
  const [reload, setReload] = useState(0);
  const router = useRouter();

  useEffect(() => {
    listClaims(status)
      .then((r) => { setItems(r.data); setError(false); })
      .catch((e) => {
        if (e instanceof ApiClientError && e.status === 401) router.replace("/login?next=/admin/claims");
        else if (e instanceof ApiClientError && e.status === 404) router.replace("/dashboard");
        else setError(true);
      });
  }, [status, reload, router]);

  return (
    <main className="min-h-dvh bg-gradient-to-b from-brand-50 to-gray-50">
      <header className="border-b border-gray-200/70 bg-white/85">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <Link href="/" aria-label="العودة إلى الخريطة"><Logo small /></Link>
          <Link href="/dashboard" className="text-sm text-brand underline">اللوحة</Link>
        </div>
      </header>
      <div className="mx-auto max-w-3xl space-y-5 px-4 py-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">طلبات المطالبة بالعلامات</h1>
          <p className="mt-1 text-sm text-gray-500">تحقّق من كل طلب (اتصال بالشركة أو بريد على نطاقها) قبل الموافقة.</p>
        </div>
        <Tabs value={status} onChange={(s) => { setItems(null); setStatus(s); }} items={TABS} />
        {error ? (
          <div className="rounded-2xl bg-white p-6 text-center text-sm text-gray-600">
            تعذّر التحميل. <button type="button" onClick={() => { setError(false); setReload((n) => n + 1); }} className="text-brand underline">أعد المحاولة</button>
          </div>
        ) : !items ? (
          <div className="space-y-3">{[0, 1].map((i) => <div key={i} className="h-40 animate-pulse rounded-2xl bg-white/70" />)}</div>
        ) : items.length === 0 ? (
          <p className="rounded-2xl bg-white p-8 text-center text-sm text-gray-500">لا توجد طلبات هنا.</p>
        ) : (
          <ul className="space-y-3">
            {items.map((c) => <ClaimCard key={c.id} claim={c} onChanged={() => setReload((n) => n + 1)} />)}
          </ul>
        )}
      </div>
    </main>
  );
}
