import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ChevronRight, Clock, Coins, Heart, Settings, Shield } from "lucide-react";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { Avatar } from "@/components/profile/avatar";
import { HistoryList } from "@/components/series/history-list";
import { SeriesRail } from "@/components/series/series-rail";
import { requireUser } from "@/lib/auth";
import { getFavorites, getWalletBalance, getWatchHistory } from "@/lib/data/user";

export const metadata: Metadata = { title: "Профиль" };

export default async function ProfilePage() {
  await connection();
  const user = await requireUser("/profile");
  const [history, favorites, balance] = await Promise.all([getWatchHistory(3), getFavorites(user.id, 12), getWalletBalance(user.id)]);
  const name = user.profile?.username ?? user.email?.split("@")[0] ?? "Зритель";
  const isAdmin = user.profile?.role === "admin";

  return (
    <div className="mx-auto max-w-3xl pt-6">
      <section className="flex items-center gap-4 px-4">
        <Avatar url={user.profile?.avatar_url ?? null} name={name} size="lg" />
        <div className="min-w-0">
          <h1 className="truncate text-xl font-bold">{name}</h1>
          <p className="truncate text-sm text-muted">{user.email}</p>
          <p className="mt-1 flex items-center gap-1 text-xs text-muted">
            <Coins className="size-3.5 text-amber-400" aria-hidden /> {balance} монет
          </p>
        </div>
      </section>

      <nav aria-label="Разделы профиля" className="mx-4 mt-6 divide-y divide-border/60 rounded-card bg-surface">
        {[
          { href: "/history", label: "История просмотров", icon: Clock },
          { href: "/favorites", label: "Избранное", icon: Heart },
          { href: "/profile/settings", label: "Настройки аккаунта", icon: Settings },
          ...(isAdmin ? [{ href: "/admin", label: "Администрирование", icon: Shield }] : []),
        ].map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className="flex items-center gap-3 px-4 py-3.5 text-sm font-medium hover:bg-surface-2">
            <Icon className="size-5 text-muted" aria-hidden />
            <span className="flex-1">{label}</span>
            <ChevronRight className="size-4 text-muted" aria-hidden />
          </Link>
        ))}
      </nav>

      {history.length > 0 && (
        <section className="mt-6 px-4" aria-labelledby="recent-heading">
          <div className="flex items-center justify-between">
            <h2 id="recent-heading" className="text-lg font-bold">
              Недавно смотрели
            </h2>
            <Link href="/history" className="text-sm text-muted hover:text-foreground">
              Вся история
            </Link>
          </div>
          <HistoryList items={history} />
        </section>
      )}

      {favorites.length > 0 && (
        <div className="mt-2">
          <SeriesRail section={{ id: "profile-favorites", title: "Избранное", kind: "series", href: "/favorites", items: favorites }} />
        </div>
      )}

      <div className="mx-4 mt-6">
        <SignOutButton />
      </div>
    </div>
  );
}
