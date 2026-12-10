"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/ui/Icon";
import { Logo } from "@/components/ui/Logo";
import { logout } from "@/lib/api-client";
import type { SessionUser } from "@/types/auth";

/** Dashboard top bar: logo, admin link, account and sign-out. */
export function DashboardHeader({ user }: { user: SessionUser | null }) {
  const router = useRouter();
  return (
    <header className="sticky top-0 z-10 border-b border-gray-200/70 bg-white/85 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
        <Link href="/" aria-label="العودة إلى الخريطة"><Logo small /></Link>
        {user && (
          <div className="flex items-center gap-2">
            {user.is_admin && (
              <Link href="/admin/claims" className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 hover:bg-gray-50">طلبات المطالبة</Link>
            )}
            <span dir="ltr" className="hidden rounded-full bg-gray-100 px-3 py-1 text-xs text-gray-600 sm:inline">{user.email}</span>
            <button type="button" onClick={() => logout().finally(() => router.replace("/login"))}
              className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 hover:bg-gray-50">
              <Icon name="logout" className="size-4" /> خروج
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
