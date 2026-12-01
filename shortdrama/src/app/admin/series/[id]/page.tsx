import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowDown, ArrowUp, ExternalLink, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ActionButton } from "@/components/admin/action-button";
import { ACCESS_LABELS } from "@/components/admin/episode-form";
import { ImageUpload } from "@/components/admin/image-upload";
import { SeriesForm } from "@/components/admin/series-form";
import { FormMessage } from "@/components/forms/form-message";
import { deleteSeriesAction, setSeriesPosterAction, updateSeriesAction } from "@/lib/actions/admin/series";
import { deleteEpisodeAction, moveEpisodeAction, setEpisodePublishedAction } from "@/lib/actions/admin/episodes";
import { adminGetSeries, adminListGenres } from "@/lib/data/admin";
import { isUuid } from "@/lib/data/watch";
import { formatDuration } from "@/lib/format";

export const metadata: Metadata = { title: "Сериал" };

export default async function AdminSeriesEditPage({ params, searchParams }: PageProps<"/admin/series/[id]">) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [detail, genres, query] = await Promise.all([adminGetSeries(id), adminListGenres(), searchParams]);
  if (!detail) notFound();
  const { series, genreIds, episodes } = detail;

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <Link href="/admin/series" className="text-sm text-muted hover:text-foreground">
          ← Сериалы
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold">{series.title}</h1>
          <div className="flex items-center gap-2">
            {series.is_published && (
              <Button asChild variant="ghost" size="sm">
                <Link href={`/series/${series.slug}`} target="_blank">
                  На сайте <ExternalLink className="size-3.5" aria-hidden />
                </Link>
              </Button>
            )}
            <ActionButton
              action={deleteSeriesAction.bind(null, series.id)}
              confirm={`Удалить «${series.title}» вместе со всеми сериями и видео? Это действие необратимо.`}
              variant="ghost"
              redirectTo="/admin/series"
            >
              <Trash2 className="size-4" aria-hidden /> Удалить
            </ActionButton>
          </div>
        </div>
        {query.created && <FormMessage state={{ status: "success", message: "Сериал создан. Добавьте постер и серии." }} />}
      </div>

      <div className="grid gap-8 lg:grid-cols-[200px_1fr]">
        <ImageUpload
          bucket="posters"
          folder={series.id}
          currentUrl={series.poster_url}
          save={setSeriesPosterAction.bind(null, series.id)}
          aspect="poster"
          label="Постер"
        />
        <SeriesForm
          action={updateSeriesAction.bind(null, series.id)}
          genres={genres}
          initial={{ ...series, genreIds }}
          submitLabel="Сохранить"
        />
      </div>

      <section aria-labelledby="episodes-heading" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 id="episodes-heading" className="text-xl font-bold">
            Серии ({episodes.length})
          </h2>
          <Button asChild size="sm">
            <Link href={`/admin/series/${series.id}/episodes/new`}>
              <Plus className="size-4" aria-hidden /> Добавить серию
            </Link>
          </Button>
        </div>
        {episodes.length === 0 ? (
          <p className="rounded-card border border-dashed border-border p-6 text-center text-sm text-muted">Серий пока нет.</p>
        ) : (
          <ul className="divide-y divide-border/60 rounded-card border border-border">
            {episodes.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center gap-3 p-3">
                <div className="flex gap-1">
                  <ActionButton action={moveEpisodeAction.bind(null, e.id, "up")} variant="ghost" size="icon" label="Выше">
                    <ArrowUp className="size-4" />
                  </ActionButton>
                  <ActionButton action={moveEpisodeAction.bind(null, e.id, "down")} variant="ghost" size="icon" label="Ниже">
                    <ArrowDown className="size-4" />
                  </ActionButton>
                </div>
                <div className="min-w-[12rem] flex-1">
                  <Link href={`/admin/episodes/${e.id}`} className="font-semibold hover:underline">
                    Серия {e.episode_number}
                    {e.title ? `: ${e.title}` : ""}
                  </Link>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                    <Badge variant={e.is_published ? "default" : "outline"}>{e.is_published ? "Опубликована" : "Скрыта"}</Badge>
                    <span>{ACCESS_LABELS[e.access_type]}{e.access_type === "coins" ? ` · ${e.price}` : ""}</span>
                    <span>· {formatDuration(e.duration_seconds)}</span>
                    <span className={e.source ? "" : "text-accent-text"}>· {e.source ? (e.source.kind === "storage" ? "видео загружено" : e.source.kind === "hls" ? "HLS" : "внешняя ссылка") : "нет видео"}</span>
                    <span>· {e.views_count} просм.</span>
                  </div>
                </div>
                <ActionButton action={setEpisodePublishedAction.bind(null, e.id, !e.is_published)} variant="outline">
                  {e.is_published ? "Скрыть" : "Опубликовать"}
                </ActionButton>
                <Button asChild variant="secondary" size="sm">
                  <Link href={`/admin/episodes/${e.id}`}>Изменить</Link>
                </Button>
                <ActionButton
                  action={deleteEpisodeAction.bind(null, e.id)}
                  confirm={`Удалить серию ${e.episode_number} вместе с видео? Остальные серии будут перенумерованы.`}
                  variant="ghost"
                  size="icon"
                  label="Удалить серию"
                >
                  <Trash2 className="size-4" />
                </ActionButton>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
