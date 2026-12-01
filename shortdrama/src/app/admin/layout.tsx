import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ExternalLink } from "lucide-react";
import { AdminNav } from "@/components/admin/admin-nav";
import { SetupNotice } from "@/components/setup-notice";
import { requireAdmin } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/env";

export const metadata: Metadata = {
  title: { default: "Администрирование", template: "%s · Админка ShortDrama" },
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  await connection();
  if (!isSupabaseConfigured()) return <SetupNotice />;
  // Server-side role check (404 for non-admins); RLS enforces it again on every query.
  await requireAdmin();

  return (
    <div className="min-h-full">
      <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur-lg">
        <div className="mx-auto max-w-6xl space-y-2 px-4 py-3">
          <div className="flex items-center justify-between">
            <Link href="/admin" className="font-extrabold">
              Short<span className="text-accent-text">Drama</span> <span className="font-medium text-muted">· админка</span>
            </Link>
            <Link href="/" className="flex items-center gap-1 text-sm text-muted hover:text-foreground">
              На сайт <ExternalLink className="size-3.5" aria-hidden />
            </Link>
          </div>
          <AdminNav />
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
    </div>
  );
}
