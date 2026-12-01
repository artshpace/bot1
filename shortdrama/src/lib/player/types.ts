import type { EpisodeAccessStatus } from "@/types/database";

/** What the client needs to start playback (or to show why it cannot). */
export type PlaybackSource =
  | { status: "ok"; url: string; kind: "file" | "hls"; mimeType: string | null }
  | { status: Exclude<EpisodeAccessStatus, "ok"> | "error" };

export type PlayerEpisode = {
  id: string;
  number: number;
  title: string | null;
  durationSeconds: number;
  thumbnailUrl: string | null;
  accessType: "free" | "locked" | "subscription" | "coins";
  price: number;
  access: EpisodeAccessStatus;
};

export type PlayerSeries = {
  id: string;
  slug: string;
  title: string;
  posterUrl: string | null;
};

export type SavedPosition = {
  episodeId: string;
  positionSeconds: number;
  completionPercent: number;
};
