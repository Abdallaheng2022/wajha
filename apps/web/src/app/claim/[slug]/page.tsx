import Link from "next/link";
import { Suspense } from "react";
import { ClaimForm } from "@/components/claims/ClaimForm";
import { Logo } from "@/components/ui/Logo";

export const metadata = { title: "طالِب بصفحة علامتك · وِجهة" };

// params is runtime data: read it inside Suspense so the shell can prerender.
async function ClaimFormFor({ params }: { params: PageProps<"/claim/[slug]">["params"] }) {
  const { slug } = await params;
  return <ClaimForm slug={slug} />;
}

export default function ClaimPage({ params }: PageProps<"/claim/[slug]">) {
  return (
    <main className="min-h-dvh bg-gradient-to-br from-brand-50 via-white to-accent-50 px-4 py-6">
      <div className="mx-auto max-w-xl space-y-5">
        <Link href="/" aria-label="العودة إلى الخريطة" className="inline-block"><Logo /></Link>
        <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-white/70" />}>
          <ClaimFormFor params={params} />
        </Suspense>
      </div>
    </main>
  );
}
