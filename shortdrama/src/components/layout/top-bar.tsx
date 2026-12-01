import Link from "next/link";
import { Search, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/profile/avatar";
import { GuestProgressSync } from "@/components/auth/guest-progress-sync";
import { getCurrentUser } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/env";
import { ROUTES } from "@/lib/routes";
import { DesktopNav } from "./desktop-nav";
import { Logo } from "./logo";

export async function TopBar() {
  const user = isSupabaseConfigured() ? await getCurrentUser() : null;
  const name = user?.profile?.username ?? user?.email ?? null;
  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/85 pt-[env(safe-area-inset-top)] backdrop-blur-lg">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4">
        <GuestProgressSync userId={user?.id ?? null} />
        <Logo />
        <div className="flex-1">
          <DesktopNav />
        </div>
        <Button asChild variant="ghost" size="icon" aria-label="Поиск">
          <Link href={ROUTES.search}>
            <Search className="size-5" />
          </Link>
        </Button>
        {user ? (
          <Link href={ROUTES.profile} aria-label="Профиль" className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-accent">
            <Avatar url={user.profile?.avatar_url ?? null} name={name} />
          </Link>
        ) : (
          <Button asChild variant="ghost" size="sm" className="hidden md:inline-flex">
            <Link href={ROUTES.login}>Войти</Link>
          </Button>
        )}
        {!user && (
          <Button asChild variant="ghost" size="icon" aria-label="Войти" className="md:hidden">
            <Link href={ROUTES.login}>
              <UserRound className="size-5" />
            </Link>
          </Button>
        )}
      </div>
    </header>
  );
}
