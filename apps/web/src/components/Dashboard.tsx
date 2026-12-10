"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { BranchEditRow } from "@/components/BranchEditRow";
import { BulkBar } from "@/components/BulkBar";
import { ImportPanel } from "@/components/ImportPanel";
import { OffersPanel } from "@/components/offers/OffersPanel";
import { Tabs } from "@/components/ui/Tabs";
import { Icon } from "@/components/ui/Icon";
import { DashboardHeader } from "@/components/DashboardHeader";
import { ApiClientError, getMe, listAllMyBranches } from "@/lib/api-client";
import type { ManagedBranch, SessionUser } from "@/types/auth";

type Filter = "all" | ManagedBranch["status"];
const FILTERS: { v: Filter; l: string }[] = [
  { v: "all", l: "الكل" }, { v: "active", l: "ظاهرة" }, { v: "hidden", l: "مخفية" }, { v: "closed", l: "مغلقة" },
];

export function Dashboard() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [branches, setBranches] = useState<ManagedBranch[] | null>(null);
  const [error, setError] = useState(false);
  const [reload, setReload] = useState(0);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [importing, setImporting] = useState(false);
  const [tab, setTab] = useState<"branches" | "offers">("branches");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const router = useRouter();

  useEffect(() => {
    Promise.all([getMe(), listAllMyBranches()])
      .then(([me, list]) => { setUser(me.data); setBranches(list); setSelected(new Set()); setError(false); })
      .catch((e) => (e instanceof ApiClientError && e.status === 401 ? router.replace("/login?next=/dashboard") : setError(true)));
  }, [router, reload]);

  // Mirrors server rule (permissions.editableFields); the server re-checks on save.
  const canChangeStatus = (brandId: string) =>
    !!user && (user.is_admin || user.memberships.some((m) => m.brand_id === brandId && m.role === "owner"));

  // Brands whose offers this user manages (owners/admins), named from the branch list.
  const offerBrands = [...new Map((branches ?? []).filter((b) => canChangeStatus(b.brand_id)).map((b) => [b.brand_id, { id: b.brand_id, name: b.brand_name }])).values()];

  const toggle = (id: string) => setSelected((s) => { const n = new Set(s); if (!n.delete(id)) n.add(id); return n; });
  const picked = (branches ?? []).filter((b) => selected.has(b.id));
  const merge = (nbs: ManagedBranch[]) => { const m = new Map(nbs.map((b) => [b.id, b])); setBranches((xs) => xs!.map((x) => m.get(x.id) ?? x)); };

  const count = (s: Filter) => branches?.filter((b) => s === "all" || b.status === s).length ?? 0;
  const shown = useMemo(() => {
    const n = q.trim().toLowerCase();
    return (branches ?? []).filter((b) => (filter === "all" || b.status === filter)
      && (!n || [b.name, b.address, b.brand_name, b.phone].some((x) => x?.toLowerCase().includes(n))));
  }, [branches, q, filter]);

  return (
    <main className="min-h-dvh bg-gradient-to-b from-brand-50 to-gray-50">
      <DashboardHeader user={user} />

      <section className="mx-auto max-w-5xl space-y-5 px-4 py-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-brand-900">لوحة العلامة</h1>
            <p className="mt-1 text-sm text-gray-500">عدّل بيانات فروعك، وتظهر التعديلات في البحث خلال لحظات.</p>
          </div>
          {user && !importing && tab === "branches" && (
            <button type="button" onClick={() => setImporting(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-brand-100 bg-white px-4 py-2.5 text-sm font-medium text-brand shadow-sm hover:bg-brand-50">
              <Icon name="upload" className="size-4" /> استيراد من Excel
            </button>
          )}
        </div>

        {offerBrands.length > 0 && (
          <Tabs value={tab} onChange={setTab} items={[["branches", "الفروع", "store"], ["offers", "العروض", "tag"]]} />
        )}

        {tab === "offers" && branches && <OffersPanel brands={offerBrands} branches={branches} />}

        {tab === "branches" && importing && <ImportPanel onClose={() => setImporting(false)} onApplied={() => setReload((x) => x + 1)} />}

        {error && (
          <div role="alert" className="rounded-2xl border border-red-100 bg-white p-6 text-center">
            <p className="font-medium text-red-700">تعذّر تحميل البيانات</p>
            <button type="button" onClick={() => setReload((x) => x + 1)}
              className="mt-3 rounded-xl bg-brand px-4 py-2 text-sm text-white hover:bg-brand-600">إعادة المحاولة</button>
          </div>
        )}

        {!error && !branches && (
          <div role="status" aria-label="جارٍ التحميل" className="space-y-3">
            {[0, 1, 2].map((i) => <div key={i} className="skeleton h-40 rounded-2xl" />)}
          </div>
        )}

        {branches && branches.length === 0 && (
          <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-10 text-center">
            <Icon name="store" className="mx-auto size-10 text-gray-300" />
            <p className="mt-3 font-medium text-gray-700">لا توجد فروع مرتبطة بحسابك</p>
            <p className="mt-1 text-sm text-gray-500">تواصل مع مدير العلامة ليمنحك صلاحية على الفروع.</p>
          </div>
        )}

        {tab === "branches" && branches && branches.length > 0 && (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {FILTERS.map((f) => (
                <button key={f.v} type="button" onClick={() => setFilter(f.v)} aria-pressed={filter === f.v}
                  className={`rounded-2xl border p-4 text-start transition ${filter === f.v ? "border-brand bg-brand text-white shadow" : "border-gray-200 bg-white hover:border-brand-100"}`}>
                  <span className="block text-2xl font-bold">{count(f.v)}</span>
                  <span className={`text-sm ${filter === f.v ? "text-white/80" : "text-gray-500"}`}>{f.v === "all" ? "كل الفروع" : f.l}</span>
                </button>
              ))}
            </div>

            <label className="relative block">
              <span className="sr-only">ابحث في فروعك</span>
              <Icon name="search" className="pointer-events-none absolute start-4 top-1/2 size-5 -translate-y-1/2 text-gray-400" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث بالاسم أو العنوان أو الهاتف…"
                className="w-full rounded-2xl border border-gray-200 bg-white py-3 pe-4 ps-12 shadow-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand-100" />
            </label>

            {shown.length === 0 ? (
              <div className="rounded-2xl bg-white p-8 text-center text-gray-500">
                لا نتائج.{" "}
                <button type="button" className="font-medium text-brand underline" onClick={() => { setQ(""); setFilter("all"); }}>عرض كل الفروع</button>
              </div>
            ) : (
              <>
              <div className="flex items-center gap-3 text-sm">
                <button type="button" className="font-medium text-brand hover:underline"
                  onClick={() => setSelected(new Set([...selected, ...shown.map((b) => b.id)]))}>
                  تحديد المعروض (<bdi dir="ltr">{shown.length}</bdi>)
                </button>
                {selected.size > 0 && <span className="text-gray-400">للتعديل الجماعي على الحالة والهاتف والساعات</span>}
              </div>
              <ul className="grid gap-4 lg:grid-cols-2">
                {shown.map((b) => (
                  <BranchEditRow key={b.id} branch={b} siblings={branches!.filter((x) => x.brand_id === b.brand_id && x.id !== b.id)} canChangeStatus={canChangeStatus(b.brand_id)}
                    selected={selected.has(b.id)} onToggle={() => toggle(b.id)} onSaved={(nb) => merge([nb])} />
                ))}
              </ul>
              </>
            )}
            {picked.length > 0 && (
              <BulkBar selected={picked} canChangeStatus={picked.every((b) => canChangeStatus(b.brand_id))}
                onSaved={merge} onClear={() => setSelected(new Set())} />
            )}
          </>
        )}
      </section>
    </main>
  );
}
