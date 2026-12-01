import { Heart, House, LayoutGrid, UserRound, type LucideIcon } from "lucide-react";
import { ROUTES } from "@/lib/routes";

export type NavItem = { href: string; label: string; icon: LucideIcon };

export const NAV_ITEMS: NavItem[] = [
  { href: ROUTES.home, label: "Главная", icon: House },
  { href: ROUTES.catalog, label: "Каталог", icon: LayoutGrid },
  { href: ROUTES.favorites, label: "Избранное", icon: Heart },
  { href: ROUTES.profile, label: "Профиль", icon: UserRound },
];

export function isNavItemActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
