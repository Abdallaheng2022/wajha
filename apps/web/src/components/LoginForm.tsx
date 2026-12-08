"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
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
    <form onSubmit={onSubmit} className="w-full max-w-sm space-y-4 rounded-xl bg-white p-6 shadow">
      <h1 className="text-xl font-bold text-brand">دخول العلامات التجارية</h1>
      <label className="block text-sm">
        البريد الإلكتروني
        <input name="email" type="email" required autoComplete="username" dir="ltr"
          className="mt-1 w-full rounded-lg border px-3 py-2" />
      </label>
      <label className="block text-sm">
        كلمة المرور
        <input name="password" type="password" required autoComplete="current-password" dir="ltr"
          className="mt-1 w-full rounded-lg border px-3 py-2" />
      </label>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button disabled={busy} className="w-full rounded-lg bg-brand py-2 font-medium text-white disabled:opacity-60">
        {busy ? "جارٍ الدخول…" : "دخول"}
      </button>
    </form>
  );
}
