"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/admin", label: "Обзор" },
  { href: "/admin/series", label: "Сериалы" },
  { href: "/admin/home", label: "Главная" },
  { href: "/admin/genres", label: "Жанры" },
  { href: "/admin/users", label: "Пользователи" },
];

export function AdminNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Разделы администрирования" className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none]">
      <ul className="flex gap-1">
        {ITEMS.map(({ href, label }) => {
          const active = href === "/admin" ? pathname === href : pathname.startsWith(href) || (href === "/admin/series" && pathname.startsWith("/admin/episodes"));
          return (
            <li key={href} className="shrink-0">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex rounded-full px-3 py-1.5 text-sm font-medium transition-colors",
                  active ? "bg-accent text-accent-foreground" : "text-muted hover:bg-surface-2 hover:text-foreground",
                )}
              >
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
