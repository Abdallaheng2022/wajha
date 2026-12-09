"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Field } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { ApiClientError, getClaimableBrand, submitClaim } from "@/lib/api-client";
import type { ClaimableBrand } from "@/types/claim";

type State = "loading" | "missing" | "error" | "form" | "sent";

export function ClaimForm({ slug }: { slug: string }) {
  const [brand, setBrand] = useState<ClaimableBrand | null>(null);
  const [state, setState] = useState<State>("loading");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getClaimableBrand(slug)
      .then((r) => { setBrand(r.data); setState("form"); })
      .catch((e) => setState(e instanceof ApiClientError && e.status === 404 ? "missing" : "error"));
  }, [slug]);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) ?? "").trim();
    setBusy(true);
    setError(null);
    try {
      await submitClaim({ brand_slug: slug, name: v("name"), email: v("email"), phone: v("phone"),
        job_title: v("job_title"), message: v("message") || null, website: v("website") });
      setState("sent");
    } catch (err) {
      setError(err instanceof ApiClientError && err.code !== "invalid_input" ? err.message : "تحقق من الحقول وحاول مجدداً");
    } finally {
      setBusy(false);
    }
  }

  if (state === "loading") return <div className="h-96 animate-pulse rounded-3xl bg-white/70" />;
  if (state === "missing" || state === "error")
    return (
      <Notice icon="alert" title={state === "missing" ? "العلامة غير موجودة" : "تعذّر التحميل"}
        text={state === "missing" ? "تأكد من الرابط، أو ابحث عن علامتك في الخريطة." : "تحقق من الاتصال وأعد تحميل الصفحة."} />
    );
  if (state === "sent")
    return <Notice icon="check" title="وصلنا طلبك"
      text="سنتواصل معك على الهاتف أو البريد للتأكد من أنك تمثّل العلامة، ثم نرسل لك رابط تفعيل حسابك." />;
  if (brand!.verified)
    return <Notice icon="check" title={`«${brand!.name}» تديرها جهة مؤكدة`}
      text="إن كنت من فريق العلامة فاطلب من مسؤول الحساب إضافتك." />;

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-3xl bg-white p-6 shadow-xl shadow-brand-900/10 sm:p-7">
      <div className="flex items-center gap-3">
        <span className="grid size-12 place-items-center rounded-2xl bg-brand-50 text-xl font-bold text-brand">{brand!.name.charAt(0)}</span>
        <div>
          <h1 className="text-xl font-bold text-gray-900">هل أنت صاحب «{brand!.name}»؟</h1>
          <p className="text-sm text-gray-500"><bdi dir="ltr">{brand!.branches}</bdi> فرعاً على الخريطة الآن</p>
        </div>
      </div>
      <ul className="space-y-1.5 rounded-2xl bg-brand-50/60 p-4 text-sm text-brand-900">
        {["صحّح العناوين والأرقام وأضف الفروع الناقصة", "أضف ساعات العمل ليظهر «مفتوح الآن»", "انشر عروضك لزبائن قريبين منك", "علامة «مؤكدة» بجانب اسمك"]
          .map((t) => <li key={t} className="flex gap-2"><Icon name="check" className="mt-0.5 size-4 shrink-0" />{t}</li>)}
      </ul>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="الاسم الكامل" name="name" required minLength={2} maxLength={80} autoComplete="name" />
        <Field label="المنصب" name="job_title" required minLength={2} maxLength={80} placeholder="مثلاً: مدير التسويق" />
        <Field label="بريد العمل" name="email" type="email" required dir="ltr" autoComplete="email" hint="يُفضّل بريد على نطاق الشركة" />
        <Field label="رقم الهاتف" name="phone" type="tel" required dir="ltr" autoComplete="tel" placeholder="+90 5xx xxx xx xx" />
      </div>
      <Field label="ملاحظة (اختياري)" name="message" multiline maxLength={500} />
      {/* Honeypot: invisible to people. */}
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
      {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <button disabled={busy} className="w-full rounded-xl bg-brand py-3 font-semibold text-white transition hover:bg-brand-600 disabled:opacity-60">
        {busy ? "جارٍ الإرسال…" : "أرسل الطلب"}
      </button>
      <p className="text-center text-xs text-gray-400">نراجع كل طلب يدوياً. لديك حساب؟ <Link href="/login" className="text-brand underline">ادخل</Link></p>
    </form>
  );
}

function Notice({ icon, title, text }: { icon: "check" | "alert"; title: string; text: string }) {
  return (
    <div className="rounded-3xl bg-white p-8 text-center shadow-xl shadow-brand-900/10">
      <span className={`mx-auto grid size-14 place-items-center rounded-full ${icon === "check" ? "bg-green-50 text-green-600" : "bg-amber-50 text-amber-600"}`}>
        <Icon name={icon} className="size-7" />
      </span>
      <h1 className="mt-4 text-lg font-bold text-gray-900">{title}</h1>
      <p className="mt-2 text-sm text-gray-500">{text}</p>
      <Link href="/" className="mt-6 inline-block rounded-xl border border-gray-200 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">العودة إلى الخريطة</Link>
    </div>
  );
}
