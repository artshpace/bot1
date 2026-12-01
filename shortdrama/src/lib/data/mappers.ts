import type { EpisodeAccessStatus } from "@/types/database";
import type { EpisodeListItem, GenreRef, ResumeTarget, SeriesCard } from "./types";

/** Columns needed to render a series card (one embedded request, no N+1). */
export const SERIES_CARD_SELECT =
  "id, slug, title, description, poster_url, status, episodes_count, views_count, is_featured, published_at, series_genres(position, genres(id, name, slug))";

type SeriesCardRow = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  poster_url: string | null;
  status: SeriesCard["status"];
  episodes_count: number;
  views_count: number;
  is_featured: boolean;
  published_at: string | null;
  series_genres: { position: number; genres: GenreRef | null }[] | null;
};

export function toSeriesCard(row: SeriesCardRow): SeriesCard {
  const genres = [...(row.series_genres ?? [])]
    .sort((a, b) => a.position - b.position)
    .flatMap((sg) => (sg.genres ? [sg.genres] : []));

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    posterUrl: row.poster_url,
    status: row.status,
    episodesCount: row.episodes_count,
    viewsCount: row.views_count,
    isFeatured: row.is_featured,
    publishedAt: row.published_at,
    genres,
  };
}

/** Restores the order of `ids` (e.g. ranking from an RPC) on fetched rows. */
export function orderByIds<T extends { id: string }>(items: T[], ids: string[]): T[] {
  const byId = new Map(items.map((item) => [item.id, item]));
  return ids.flatMap((id) => {
    const item = byId.get(id);
    return item ? [item] : [];
  });
}

const KNOWN_STATUSES: readonly EpisodeAccessStatus[] = ["ok", "locked", "login_required", "not_found", "no_source"];

export function toAccessStatus(value: string | null | undefined): EpisodeAccessStatus {
  return KNOWN_STATUSES.includes(value as EpisodeAccessStatus) ? (value as EpisodeAccessStatus) : "locked";
}

export const NEW_BADGE_DAYS = 14;
export const POPULAR_BADGE_MIN_VIEWS = 500;

export type SeriesBadge = "new" | "popular" | null;

export function seriesBadge(series: Pick<SeriesCard, "publishedAt" | "viewsCount">, now: Date = new Date()): SeriesBadge {
  if (series.publishedAt) {
    const ageMs = now.getTime() - new Date(series.publishedAt).getTime();
    if (ageMs >= 0 && ageMs < NEW_BADGE_DAYS * 86_400_000) {
      return "new";
    }
  }
  return series.viewsCount >= POPULAR_BADGE_MIN_VIEWS ? "popular" : null;
}

export type LastProgress = {
  episodeId: string;
  positionSeconds: number;
  isCompleted: boolean;
};

/** A finished episode near its end counts as watched. */
const COMPLETED_PERCENT = 95;

/**
 * Where "Watch" should lead: the last watched episode (or the next one when it
 * was finished), otherwise the first episode.
 */
export function resolveResumeTarget(
  episodes: Pick<EpisodeListItem, "id" | "number">[],
  last: (LastProgress & { completionPercent?: number }) | null,
): ResumeTarget | null {
  if (episodes.length === 0) {
    return null;
  }
  const first = episodes[0];
  const fromStart: ResumeTarget = { episodeId: first.id, episodeNumber: first.number, positionSeconds: 0, isContinue: false };

  if (!last) {
    return fromStart;
  }
  const index = episodes.findIndex((e) => e.id === last.episodeId);
  if (index === -1) {
    return fromStart;
  }

  const finished = last.isCompleted || (last.completionPercent ?? 0) >= COMPLETED_PERCENT;
  if (finished) {
    const next = episodes[index + 1];
    const target = next ?? episodes[index];
    return { episodeId: target.id, episodeNumber: target.number, positionSeconds: 0, isContinue: true };
  }

  const current = episodes[index];
  return { episodeId: current.id, episodeNumber: current.number, positionSeconds: last.positionSeconds, isContinue: true };
}
