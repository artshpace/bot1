import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { PlaybackSource, PlayerEpisode, PlayerSeries, SavedPosition } from "@/lib/player/types";
import { toAccessStatus } from "./mappers";
import { resolveEpisodeSource } from "./playback";
import { unwrap } from "./errors";

export type WatchContext = {
  series: PlayerSeries & { ongoing: boolean };
  episodes: PlayerEpisode[];
  currentId: string;
  source: PlaybackSource;
  saved: SavedPosition | null;
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

/** Everything the watch screen needs: series, episode list with access, first source, saved position. */
export const getWatchContext = cache(async (episodeId: string, userId: string | null): Promise<WatchContext | null> => {
  if (!isUuid(episodeId)) {
    return null;
  }
  const supabase = await createClient();

  // RLS hides unpublished episodes and series, so a missing row means "not found".
  const { data: episode, error } = await supabase
    .from("episodes")
    .select("id, series_id, series(id, slug, title, poster_url, status, is_published)")
    .eq("id", episodeId)
    .maybeSingle();
  if (error) unwrap({ data: null, error }, "watch.episode");
  const seriesRow = episode?.series;
  if (!episode || !seriesRow || !seriesRow.is_published) {
    return null;
  }

  const [episodesResult, accessResult, progressResult, source] = await Promise.all([
    supabase
      .from("episodes")
      .select("id, episode_number, title, duration_seconds, thumbnail_url, access_type, price")
      .eq("series_id", seriesRow.id)
      .eq("is_published", true)
      .order("episode_number"),
    supabase.rpc("series_episode_access", { p_series_id: seriesRow.id }),
    userId
      ? supabase
          .from("watch_progress")
          .select("episode_id, position_seconds, completion_percent")
          .eq("user_id", userId)
          .eq("episode_id", episodeId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    resolveEpisodeSource(supabase, episodeId),
  ]);

  const accessById = new Map(unwrap(accessResult, "watch.access").map((a) => [a.episode_id, a.status]));
  const episodes: PlayerEpisode[] = unwrap(episodesResult, "watch.episodes").map((e) => ({
    id: e.id,
    number: e.episode_number,
    title: e.title,
    durationSeconds: e.duration_seconds,
    thumbnailUrl: e.thumbnail_url,
    accessType: e.access_type,
    price: e.price,
    access: toAccessStatus(accessById.get(e.id)),
  }));
  if (progressResult.error) unwrap(progressResult, "watch.progress");

  const progress = progressResult.data;
  return {
    series: {
      id: seriesRow.id,
      slug: seriesRow.slug,
      title: seriesRow.title,
      posterUrl: seriesRow.poster_url,
      ongoing: seriesRow.status === "ongoing",
    },
    episodes,
    currentId: episodeId,
    source,
    saved: progress
      ? {
          episodeId: progress.episode_id,
          positionSeconds: Number(progress.position_seconds),
          completionPercent: progress.completion_percent,
        }
      : null,
  };
});
