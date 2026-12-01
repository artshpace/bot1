import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDown, ArrowUp, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ActionButton } from "@/components/admin/action-button";
import { moveSeriesAction, setSeriesPublishedAction } from "@/lib/actions/admin/series";
import { adminListSeries } from "@/lib/data/admin";
import { formatViews } from "@/lib/format";

export const metadata: Metadata = { title: "Сериалы" };

export default async function AdminSeriesPage() {
  const series = await adminListSeries();
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Сериалы</h1>
        <Button asChild>
          <Link href="/admin/series/new">
            <Plus className="size-4" aria-hidden /> Новый сериал
          </Link>
        </Button>
      </div>
      <p className="text-sm text-muted">Порядок списка = порядок в каталоге по умолчанию.</p>

      {series.length === 0 ? (
        <p className="rounded-card border border-dashed border-border p-8 text-center text-sm text-muted">Сериалов пока нет.</p>
      ) : (
        <ul className="divide-y divide-border/60 rounded-card border border-border">
          {series.map((s, index) => (
            <li key={s.id} className="flex flex-wrap items-center gap-3 p-3">
              <div className="flex flex-col gap-1">
                <ActionButton action={moveSeriesAction.bind(null, s.id, "up")} variant="ghost" size="icon" label="Выше">
                  <ArrowUp className="size-4" />
                </ActionButton>
                <ActionButton action={moveSeriesAction.bind(null, s.id, "down")} variant="ghost" size="icon" label="Ниже">
                  <ArrowDown className="size-4" />
                </ActionButton>
              </div>
              <div className="aspect-[3/4] w-12 shrink-0 overflow-hidden rounded-md bg-surface-2">
                {/* eslint-disable-next-line @next/next/no-img-element -- admin thumbnail */}
                {s.poster_url && <img src={s.poster_url} alt="" className="h-full w-full object-cover" />}
              </div>
              <div className="min-w-[12rem] flex-1">
                <Link href={`/admin/series/${s.id}`} className="font-semibold hover:underline">
                  {index + 1}. {s.title}
                </Link>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                  <Badge variant={s.is_published ? "default" : "outline"}>{s.is_published ? "Опубликован" : "Черновик"}</Badge>
                  {s.is_featured && <Badge variant="outline">Рекомендуем</Badge>}
                  <span>
                    {s.episodes_count}/{s.totalEpisodes} серий опубл.
                  </span>
                  <span>· {formatViews(s.views_count)} просм.</span>
                  <span>· {s.status === "completed" ? "завершён" : "выходит"}</span>
                </div>
              </div>
              <ActionButton action={setSeriesPublishedAction.bind(null, s.id, !s.is_published)} variant="outline">
                {s.is_published ? "Скрыть" : "Опубликовать"}
              </ActionButton>
              <Button asChild variant="secondary" size="sm">
                <Link href={`/admin/series/${s.id}`}>Изменить</Link>
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
