import type { Metadata } from "next";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SearchForm } from "@/components/catalog/search-form";
import { UserActions } from "@/components/admin/user-actions";
import { Avatar } from "@/components/profile/avatar";
import { requireAdmin } from "@/lib/auth";
import { ADMIN_USERS_PAGE_SIZE, adminListUsers } from "@/lib/data/admin";
import { normalizeSearchQuery } from "@/lib/search";

export const metadata: Metadata = { title: "Пользователи" };

const dateFormatter = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short", year: "numeric" });

export default async function AdminUsersPage({ searchParams }: PageProps<"/admin/users">) {
  const me = await requireAdmin("/admin/users");
  const params = await searchParams;
  const q = normalizeSearchQuery(params.q);
  const pageRaw = Number.parseInt(String(Array.isArray(params.page) ? params.page[0] : (params.page ?? "1")), 10);
  const page = Number.isFinite(pageRaw) && pageRaw > 0 ? Math.min(pageRaw, 1000) : 1;
  const { users, total } = await adminListUsers(q, page);
  const pages = Math.max(1, Math.ceil(total / ADMIN_USERS_PAGE_SIZE));
  const href = (p: number) => `/admin/users?${new URLSearchParams({ ...(q ? { q } : {}), page: String(p) })}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Пользователи</h1>
        <p className="text-sm text-muted">Всего: {total}</p>
      </div>
      <div className="max-w-md">
        <SearchForm action="/admin/users" defaultValue={q} placeholder="Email или имя" label="Поиск пользователей" />
      </div>

      {users.length === 0 ? (
        <p className="rounded-card border border-dashed border-border p-8 text-center text-sm text-muted">Никого не найдено.</p>
      ) : (
        <ul className="divide-y divide-border/60 rounded-card border border-border">
          {users.map((u) => {
            const name = u.username ?? u.email ?? "без имени";
            return (
              <li key={u.id} className="flex flex-wrap items-center gap-3 p-3">
                <Avatar url={u.avatar_url} name={name} />
                <div className="min-w-[12rem] flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-medium">
                    {name}
                    {u.role === "admin" && <Badge>Админ</Badge>}
                    {u.is_blocked && <Badge variant="outline">Заблокирован</Badge>}
                  </p>
                  <p className="truncate text-xs text-muted">
                    {u.email} · с {dateFormatter.format(new Date(u.created_at))} · просмотрено серий: {u.episodes_watched}
                  </p>
                </div>
                <UserActions userId={u.id} name={name} blocked={u.is_blocked} role={u.role} isSelf={u.id === me.id} />
              </li>
            );
          })}
        </ul>
      )}

      {pages > 1 && (
        <nav aria-label="Страницы" className="flex items-center justify-center gap-3">
          {page > 1 && (
            <Button asChild variant="secondary" size="sm">
              <Link href={href(page - 1)}>Назад</Link>
            </Button>
          )}
          <span className="text-sm text-muted">
            {page} из {pages}
          </span>
          {page < pages && (
            <Button asChild variant="secondary" size="sm">
              <Link href={href(page + 1)}>Далее</Link>
            </Button>
          )}
        </nav>
      )}
    </div>
  );
}
