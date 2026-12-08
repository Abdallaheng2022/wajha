"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Logo } from "@/components/ui/Logo";
import { ApiClientError, login } from "@/lib/api-client";

export function LoginForm() {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      await login(String(f.get("email")), String(f.get("password")));
      const next = new URLSearchParams(location.search).get("next");
      // Only same-site relative paths, to avoid open redirects.
      router.replace(next?.startsWith("/") && !next.startsWith("//") ? next : "/dashboard");
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "تعذّر تسجيل الدخول");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="w-full max-w-sm space-y-5 rounded-3xl bg-white p-7 shadow-xl shadow-brand-900/10">
      <Logo />
      <div>
        <h1 className="text-xl font-bold text-gray-900">دخول أصحاب العلامات</h1>
        <p className="mt-1 text-sm text-gray-500">حدّث بيانات فروعك ليجدك الزبائن بسهولة.</p>
      </div>
      <label className="block text-sm font-medium text-gray-700">
        البريد الإلكتروني
        <input name="email" type="email" required autoComplete="username" dir="ltr"
          className="mt-1.5 w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-start outline-none transition focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/10" />
      </label>
      <label className="block text-sm font-medium text-gray-700">
        كلمة المرور
        <input name="password" type="password" required autoComplete="current-password" dir="ltr"
          className="mt-1.5 w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-start outline-none transition focus:border-brand focus:bg-white focus:ring-4 focus:ring-brand/10" />
      </label>
      {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <button disabled={busy} className="w-full rounded-xl bg-brand py-3 font-semibold text-white transition hover:bg-brand-600 disabled:opacity-60">
        {busy ? "جارٍ الدخول…" : "دخول"}
      </button>
    </form>
  );
}
