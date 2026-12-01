import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Eye } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { EpisodeList } from "@/components/series/episode-list";
import { ExpandableText } from "@/components/series/expandable-text";
import { FavoriteButton } from "@/components/series/favorite-button";
import { Poster } from "@/components/series/poster";
import { WatchButton } from "@/components/series/watch-button";
import { SetupNotice } from "@/components/setup-notice";
import { catalogHref } from "@/components/catalog/filter-link";
import { getCurrentUser } from "@/lib/auth";
import { getSeriesCardBySlug, getSeriesDetail } from "@/lib/data/series";
import { isSupabaseConfigured } from "@/lib/env";
import { formatEpisodesCount, formatViews } from "@/lib/format";

export async function generateMetadata({ params }: PageProps<"/series/[slug]">): Promise<Metadata> {
  if (!isSupabaseConfigured()) return {};
  const series = await getSeriesCardBySlug((await params).slug);
  if (!series) return { title: "Сериал не найден" };
  return {
    title: series.title,
    description: series.description?.slice(0, 160) ?? undefined,
    openGraph: series.posterUrl ? { images: [{ url: series.posterUrl }] } : undefined,
  };
}

export default async function SeriesPage({ params }: PageProps<"/series/[slug]">) {
  await connection();
  if (!isSupabaseConfigured()) {
    return <SetupNotice />;
  }

  const { slug } = await params;
  const user = await getCurrentUser();
  const detail = await getSeriesDetail(slug, user?.id ?? null);
  if (!detail) {
    notFound();
  }
  const { series, episodes, resume, isFavorite } = detail;

  return (
    <article>
      <div className="relative overflow-hidden">
        {series.posterUrl && (
          <Image
            src={series.posterUrl}
            alt=""
            fill
            sizes="100vw"
            className="scale-110 object-cover opacity-40 blur-2xl"
            aria-hidden
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-b from-background/30 via-background/70 to-background" />

        <div className="relative mx-auto max-w-6xl px-4 pb-6 pt-6 md:flex md:gap-8 md:pt-10">
          <Poster
            src={series.posterUrl}
            title={series.title}
            sizes="(min-width: 768px) 288px, 60vw"
            priority
            className="mx-auto w-[60vw] max-w-72 shadow-2xl shadow-black/60 md:mx-0 md:w-72 md:shrink-0"
          />

          <div className="mt-6 md:mt-0 md:flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={series.status === "completed" ? "outline" : "default"}>
                {series.status === "completed" ? "Завершён" : "Выходит"}
              </Badge>
              <span className="text-xs text-muted">{formatEpisodesCount(series.episodesCount)}</span>
              <span className="flex items-center gap-1 text-xs text-muted">
                <Eye className="size-3.5" aria-hidden />
                {formatViews(series.viewsCount)}
              </span>
            </div>

            <h1 className="mt-2 text-2xl font-extrabold leading-tight md:text-4xl">{series.title}</h1>

            {series.genres.length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-2" aria-label="Жанры">
                {series.genres.map((g) => (
                  <li key={g.id}>
                    <Link
                      href={catalogHref({ genre: g.slug })}
                      className="inline-flex rounded-full bg-surface-2 px-3 py-1 text-xs font-medium hover:bg-border"
                    >
                      {g.name}
                    </Link>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-5 flex items-center gap-3 md:max-w-md">
              <WatchButton
                seriesId={series.id}
                episodes={episodes.map((e) => ({ id: e.id, number: e.number }))}
                serverResume={resume}
                isAuthenticated={Boolean(user)}
              />
              <FavoriteButton
                seriesId={series.id}
                initialFavorite={isFavorite}
                isAuthenticated={Boolean(user)}
                returnTo={`/series/${series.slug}`}
              />
            </div>

            {series.description && (
              <div className="mt-5 md:max-w-2xl">
                <ExpandableText text={series.description} />
              </div>
            )}
          </div>
        </div>
      </div>

      <section aria-labelledby="episodes-heading" className="mx-auto max-w-6xl px-4 pt-2">
        <h2 id="episodes-heading" className="mb-2 text-lg font-bold">
          Эпизоды
        </h2>
        {episodes.length === 0 ? (
          <p className="py-6 text-sm text-muted">Эпизоды скоро появятся.</p>
        ) : (
          <div className="md:max-w-2xl">
            <EpisodeList episodes={episodes} currentId={resume?.isContinue ? resume.episodeId : null} />
          </div>
        )}
      </section>
    </article>
  );
}
