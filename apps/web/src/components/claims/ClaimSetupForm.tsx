"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Field } from "@/components/ui/Field";
import { ApiClientError, finishClaimSetup, getClaimSetup } from "@/lib/api-client";
import type { ClaimSetup } from "@/types/claim";

export function ClaimSetupForm() {
  const [token, setToken] = useState<string | null>(null);
  const [info, setInfo] = useState<ClaimSetup | null>(null);
  const [invalid, setInvalid] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const t = new URLSearchParams(location.search).get("token") ?? "";
    getClaimSetup(t)
      .then((r) => { setToken(t); setInfo(r.data); })
      .catch((e) => setInvalid(e instanceof ApiClientError ? e.message : "تعذّر التحقق من الرابط"));
  }, []);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const pw = info!.account_exists ? null : String(f.get("password"));
    if (pw && pw !== String(f.get("confirm"))) return setError("كلمتا المرور غير متطابقتين");
    setBusy(true);
    setError(null);
    try {
      const r = await finishClaimSetup(token!, pw);
      if (r.data.signed_in) router.replace("/dashboard");
      else setDone(true);
    } catch (err) {
      setError(err instanceof ApiClientError && err.code !== "invalid_input" ? err.message : "كلمة المرور 12 حرفاً على الأقل");
      setBusy(false);
    }
  }

  const card = "w-full max-w-sm space-y-5 rounded-3xl bg-white p-7 shadow-xl shadow-brand-900/10";
  if (invalid) return <div className={card}><h1 className="text-lg font-bold">الرابط غير صالح</h1><p className="text-sm text-gray-500">{invalid}. تواصل معنا لإرسال رابط جديد.</p></div>;
  if (!info) return <div className={`${card} h-72 animate-pulse`} />;
  if (done)
    return (
      <div className={card}>
        <h1 className="text-lg font-bold text-gray-900">أُضيفت «{info.brand_name}» إلى حسابك</h1>
        <p className="text-sm text-gray-500">ادخل بحسابك الحالي لتجدها في لوحتك.</p>
        <Link href="/login?next=/dashboard" className="block rounded-xl bg-brand py-3 text-center font-semibold text-white">دخول</Link>
      </div>
    );

  return (
    <form onSubmit={onSubmit} className={card}>
      <div>
        <h1 className="text-xl font-bold text-gray-900">مرحباً بك في وِجهة</h1>
        <p className="mt-1 text-sm text-gray-500">تمت الموافقة على طلبك لإدارة «{info.brand_name}».</p>
      </div>
      <p className="rounded-xl bg-gray-50 px-3 py-2 text-sm text-gray-600">الحساب: <bdi dir="ltr">{info.email}</bdi></p>
      {info.account_exists ? (
        <p className="text-sm text-gray-600">لديك حساب بهذا البريد. سنضيف العلامة إليه دون تغيير كلمة مرورك.</p>
      ) : (
        <>
          <Field label="كلمة المرور" name="password" type="password" required minLength={12} dir="ltr" autoComplete="new-password" hint="12 حرفاً على الأقل" />
          <Field label="تأكيد كلمة المرور" name="confirm" type="password" required minLength={12} dir="ltr" autoComplete="new-password" />
        </>
      )}
      {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <button disabled={busy} className="w-full rounded-xl bg-brand py-3 font-semibold text-white transition hover:bg-brand-600 disabled:opacity-60">
        {busy ? "جارٍ التفعيل…" : info.account_exists ? "أضف العلامة إلى حسابي" : "فعّل حسابي"}
      </button>
    </form>
  );
}
