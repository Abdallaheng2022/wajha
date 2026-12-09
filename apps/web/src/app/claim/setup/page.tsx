import { ClaimSetupForm } from "@/components/claims/ClaimSetupForm";

export const metadata = { title: "تفعيل حساب العلامة · وِجهة", robots: { index: false } };

export default function ClaimSetupPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-gradient-to-br from-brand-50 via-white to-accent-50 p-4">
      <ClaimSetupForm />
    </main>
  );
}
