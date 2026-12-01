import type { AccessType, EpisodeAccessStatus, Enums } from "@/types/database";

export type GenreRef = {
  id: string;
  name: string;
  slug: string;
};

export type SeriesCard = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  posterUrl: string | null;
  status: Enums<"series_status">;
  episodesCount: number;
  viewsCount: number;
  isFeatured: boolean;
  publishedAt: string | null;
  /** Ordered: the first one is the primary genre. */
  genres: GenreRef[];
};

export type ContinueWatchingItem = {
  series: SeriesCard;
  episodeId: string;
  episodeNumber: number;
  completionPercent: number;
};

export type HomeSection =
  | { id: string; title: string; kind: "series"; href: string | null; items: SeriesCard[] }
  | { id: string; title: string; kind: "continue"; href: null; items: ContinueWatchingItem[] };

export type EpisodeListItem = {
  id: string;
  number: number;
  title: string | null;
  durationSeconds: number;
  thumbnailUrl: string | null;
  accessType: AccessType;
  price: number;
  access: EpisodeAccessStatus;
};

export type ResumeTarget = {
  episodeId: string;
  episodeNumber: number;
  positionSeconds: number;
  /** True when the user has progress in this series. */
  isContinue: boolean;
};

export type SeriesDetail = {
  series: SeriesCard;
  episodes: EpisodeListItem[];
  resume: ResumeTarget | null;
  isFavorite: boolean;
};

export const CATALOG_SORTS = ["popular", "new"] as const;
export type CatalogSort = (typeof CATALOG_SORTS)[number];
