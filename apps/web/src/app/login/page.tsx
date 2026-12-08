import { LoginForm } from "@/components/LoginForm";

export const metadata = { title: "دخول · وِجهة" };

export default function LoginPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-gradient-to-br from-brand-50 via-white to-accent-50 p-4">
      <LoginForm />
    </main>
  );
}
