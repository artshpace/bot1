import Link from "next/link";
import { Search, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ROUTES } from "@/lib/routes";
import { DesktopNav } from "./desktop-nav";
import { Logo } from "./logo";

export function TopBar() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/85 pt-[env(safe-area-inset-top)] backdrop-blur-lg">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4">
        <Logo />
        <div className="flex-1">
          <DesktopNav />
        </div>
        <Button asChild variant="ghost" size="icon" aria-label="Поиск">
          <Link href={ROUTES.search}>
            <Search className="size-5" />
          </Link>
        </Button>
        <Button asChild variant="ghost" size="icon" aria-label="Профиль" className="md:hidden">
          <Link href={ROUTES.profile}>
            <UserRound className="size-5" />
          </Link>
        </Button>
      </div>
    </header>
  );
}
