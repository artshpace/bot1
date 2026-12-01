import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ActionButton } from "@/components/admin/action-button";
import { EpisodeForm } from "@/components/admin/episode-form";
import { ExternalSourceForm } from "@/components/admin/external-source-form";
import { ImageUpload } from "@/components/admin/image-upload";
import { VideoUpload } from "@/components/admin/video-upload";
import { FormMessage } from "@/components/forms/form-message";
import {
  deleteEpisodeAction,
  removeEpisodeSourceAction,
  setEpisodeExternalSourceAction,
  setEpisodeThumbnailAction,
  updateEpisodeAction,
} from "@/lib/actions/admin/episodes";
import { adminGetEpisode } from "@/lib/data/admin";
import { resolveEpisodeSource } from "@/lib/data/playback";
import { isUuid } from "@/lib/data/watch";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Серия" };

export default async function AdminEpisodePage({ params, searchParams }: PageProps<"/admin/episodes/[id]">) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [detail, query] = await Promise.all([adminGetEpisode(id), searchParams]);
  if (!detail) notFound();
  const { episode, series, source, siblings } = detail;

  // Admins may preview any episode (the access function returns "ok" for them).
  const preview = source ? await resolveEpisodeSource(await createClient(), id) : null;
  const index = siblings.findIndex((s) => s.id === id);
  const prev = siblings[index - 1];
  const next = siblings[index + 1];

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <Link href={`/admin/series/${series.id}`} className="text-sm text-muted hover:text-foreground">
          ← {series.title}
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold">Серия {episode.episode_number}</h1>
          <div className="flex items-center gap-1">
            {prev && (
              <Button asChild variant="ghost" size="icon" aria-label={`Серия ${prev.episode_number}`}>
                <Link href={`/admin/episodes/${prev.id}`}>
                  <ChevronLeft className="size-4" />
                </Link>
              </Button>
            )}
            {next && (
              <Button asChild variant="ghost" size="icon" aria-label={`Серия ${next.episode_number}`}>
                <Link href={`/admin/episodes/${next.id}`}>
                  <ChevronRight className="size-4" />
                </Link>
              </Button>
            )}
            <ActionButton
              action={deleteEpisodeAction.bind(null, id)}
              confirm={`Удалить серию ${episode.episode_number} вместе с видео?`}
              variant="ghost"
              redirectTo={`/admin/series/${series.id}`}
            >
              <Trash2 className="size-4" aria-hidden /> Удалить
            </ActionButton>
          </div>
        </div>
        {query.created && <FormMessage state={{ status: "success", message: "Серия создана. Загрузите видео." }} />}
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        <div className="space-y-8">
          <section aria-labelledby="video-heading" className="space-y-3 rounded-card border border-border p-4">
            <h2 id="video-heading" className="text-lg font-bold">
              Видео
            </h2>
            <p className="text-sm text-muted">
              Текущий источник:{" "}
              {source
                ? source.kind === "storage"
                  ? `файл в хранилище${source.size_bytes ? ` (${(source.size_bytes / 1024 / 1024).toFixed(1)} МБ)` : ""}`
                  : `${source.kind === "hls" ? "HLS" : "внешняя ссылка"}: ${source.external_url}`
                : "не задан — серия не воспроизводится"}
            </p>
            <VideoUpload seriesId={series.id} episodeId={id} hasVideo={source?.kind === "storage"} />
            <details className="rounded-xl bg-surface p-3">
              <summary className="cursor-pointer text-sm font-medium">Или указать внешнюю ссылку / HLS</summary>
              <div className="mt-3">
                <ExternalSourceForm
                  action={setEpisodeExternalSourceAction.bind(null, id)}
                  initial={source && source.kind !== "storage" && source.external_url ? { kind: source.kind, url: source.external_url } : null}
                />
              </div>
            </details>
            {source && (
              <ActionButton action={removeEpisodeSourceAction.bind(null, id)} confirm="Отвязать видео от серии? Загруженный файл будет удалён." variant="ghost">
                Удалить видео
              </ActionButton>
            )}
          </section>

          <section aria-labelledby="details-heading" className="space-y-3">
            <h2 id="details-heading" className="text-lg font-bold">
              Параметры
            </h2>
            {/* Remount when the duration is detected from an uploaded video. */}
            <EpisodeForm key={episode.duration_seconds} action={updateEpisodeAction.bind(null, id)} initial={episode} submitLabel="Сохранить" />
          </section>
        </div>

        <aside className="space-y-6">
          {preview?.status === "ok" && preview.kind === "file" && (
            <div className="space-y-2">
              <p className="text-sm font-medium">Предпросмотр</p>
              <video src={preview.url} controls playsInline preload="metadata" className="aspect-[9/16] w-full rounded-xl bg-black" />
            </div>
          )}
          <ImageUpload
            bucket="thumbnails"
            folder={id}
            currentUrl={episode.thumbnail_url}
            save={setEpisodeThumbnailAction.bind(null, id)}
            aspect="thumbnail"
            label="Миниатюра"
          />
        </aside>
      </div>
    </div>
  );
}
