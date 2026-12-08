"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BranchEditRow } from "@/components/BranchEditRow";
import { ApiClientError, getMe, listMyBranches, logout } from "@/lib/api-client";
import type { ManagedBranch, SessionUser } from "@/types/auth";

export function Dashboard() {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [branches, setBranches] = useState<ManagedBranch[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    const toLogin = () => router.replace("/login?next=/dashboard");
    Promise.all([getMe(), listMyBranches()])
      .then(([me, list]) => { setUser(me.data); setBranches(list.data); })
      .catch((e) => (e instanceof ApiClientError && e.status === 401 ? toLogin() : setError("تعذّر تحميل البيانات")));
  }, [router]);

  // Mirrors server rule (permissions.editableFields); the server re-checks on save.
  const canChangeStatus = (brandId: string) =>
    !!user && (user.is_admin || user.memberships.some((m) => m.brand_id === brandId && m.role === "owner"));

  return (
    <main className="min-h-dvh bg-gray-50">
      <header className="flex items-center justify-between bg-brand px-4 py-3 text-white">
        <h1 className="font-bold">لوحة العلامة · وِجهة</h1>
        {user && (
          <div className="flex items-center gap-3 text-sm">
            <span dir="ltr" className="opacity-80">{user.email}</span>
            <button type="button" onClick={() => logout().finally(() => router.replace("/login"))}
              className="rounded border border-white/40 px-3 py-1 hover:bg-white/10">خروج</button>
          </div>
        )}
      </header>
      <section className="mx-auto max-w-3xl p-4">
        {error && <p role="alert" className="text-red-700">{error}</p>}
        {!error && !branches && <p role="status" className="text-gray-500">جارٍ التحميل…</p>}
        {branches?.length === 0 && <p className="text-gray-500">لا توجد فروع مرتبطة بحسابك.</p>}
        {branches && branches.length > 0 && (
          <>
            <p className="mb-3 text-sm text-gray-500">{branches.length} فرعاً يمكنك إدارتها</p>
            <ul className="space-y-3">
              {branches.map((b) => (
                <BranchEditRow key={b.id} branch={b} canChangeStatus={canChangeStatus(b.brand_id)}
                  onSaved={(nb) => setBranches((xs) => xs!.map((x) => (x.id === nb.id ? nb : x)))} />
              ))}
            </ul>
          </>
        )}
      </section>
    </main>
  );
}
