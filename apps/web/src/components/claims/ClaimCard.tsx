"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { ApiClientError, approveClaim, rejectClaim } from "@/lib/api-client";
import { formatDateTime } from "@/lib/format";
import type { BrandClaim } from "@/types/claim";

type Props = { claim: BrandClaim; onChanged: () => void };

/** One request in the admin review list: details, then approve (shows the setup link once) or reject. */
export function ClaimCard({ claim: c, onChanged }: Props) {
  const [link, setLink] = useState<string | null>(null);
  const [emailed, setEmailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function act(kind: "approve" | "reject") {
    setBusy(true);
    setError(null);
    try {
      if (kind === "approve") { const { data } = await approveClaim(c.id); setEmailed(data.emailed); setLink(data.setup_url); }
      else { await rejectClaim(c.id); onChanged(); }
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : "تعذّر الحفظ");
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-gray-900">{c.brand_name} <span className="text-sm font-normal text-gray-400">· <bdi dir="ltr">{c.branches}</bdi> فرعاً</span></p>
          <p className="mt-0.5 text-sm text-gray-600">{c.name} — {c.job_title}</p>
        </div>
        <span className="text-xs text-gray-400">{formatDateTime(c.created_at)}</span>
      </div>
      <div className="mt-3 flex flex-wrap gap-2 text-sm">
        <a href={`mailto:${c.email}`} dir="ltr" className="rounded-lg bg-gray-50 px-2.5 py-1 text-gray-700 hover:bg-gray-100">{c.email}</a>
        <a href={`tel:${c.phone.replace(/\s/g, "")}`} dir="ltr" className="inline-flex items-center gap-1 rounded-lg bg-gray-50 px-2.5 py-1 text-gray-700 hover:bg-gray-100">
          <Icon name="phone" className="size-3.5" />{c.phone}
        </a>
      </div>
      {c.message && <p className="mt-3 rounded-xl bg-gray-50 p-3 text-sm text-gray-600">{c.message}</p>}
      {error && <p role="alert" className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

      {link ? (
        <div className="mt-4 rounded-xl border border-green-200 bg-green-50 p-3">
          <p className="text-sm font-medium text-green-800">
            {emailed
              ? <>تمت الموافقة وأُرسل رابط التفعيل إلى <bdi dir="ltr">{c.email}</bdi>. إن لم يصله، أرسل له هذا الرابط (صالح 7 أيام، ولن يظهر مرة أخرى):</>
              : "تمت الموافقة، لكن البريد لم يُرسل. أرسل هذا الرابط لصاحب الطلب بنفسك (صالح 7 أيام، ولن يظهر مرة أخرى):"}
          </p>
          <div className="mt-2 flex gap-2">
            <input readOnly value={link} dir="ltr" aria-label="رابط التفعيل" onFocus={(e) => e.currentTarget.select()}
              className="min-w-0 flex-1 rounded-lg border border-green-200 bg-white px-2 py-1.5 text-xs text-gray-700" />
            <button type="button" onClick={() => navigator.clipboard.writeText(link).then(() => setCopied(true))}
              className="inline-flex items-center gap-1 rounded-lg bg-green-600 px-3 text-sm text-white">
              <Icon name="copy" className="size-4" />{copied ? "نُسخ" : "نسخ"}
            </button>
          </div>
          <button type="button" onClick={onChanged} className="mt-2 text-xs text-green-800 underline">تم، أخفِ الطلب</button>
        </div>
      ) : c.status === "pending" && (
        <div className="mt-4 flex gap-2">
          <button type="button" disabled={busy} onClick={() => act("approve")}
            className="flex-1 rounded-xl bg-brand py-2 text-sm font-semibold text-white hover:bg-brand-600 disabled:opacity-60">
            وافق بعد التحقق
          </button>
          <button type="button" disabled={busy} onClick={() => act("reject")}
            className="rounded-xl border border-gray-200 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-60">
            رفض
          </button>
        </div>
      )}
    </li>
  );
}
