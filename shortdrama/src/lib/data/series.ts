import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { SERIES_CARD_SELECT, resolveResumeTarget, toAccessStatus, toSeriesCard } from "./mappers";
import { unwrap } from "./errors";
import type { EpisodeListItem, SeriesCard, SeriesDetail } from "./types";

/** Card-level data for metadata and headers; deduplicated per request. */
export const getSeriesCardBySlug = cache(async (slug: string): Promise<SeriesCard | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.from("series").select(SERIES_CARD_SELECT).eq("slug", slug).maybeSingle();
  if (error) {
    unwrap({ data: null, error }, "getSeriesCardBySlug");
  }
  return data ? toSeriesCard(data) : null;
});

/** Everything the series page needs, in 3–4 parallel queries. */
export async function getSeriesDetail(slug: string, userId: string | null): Promise<SeriesDetail | null> {
  const series = await getSeriesCardBySlug(slug);
  if (!series) {
    return null;
  }
  const supabase = await createClient();

  const [episodesResult, accessResult, progressResult, favoriteResult] = await Promise.all([
    supabase
      .from("episodes")
      .select("id, episode_number, title, duration_seconds, thumbnail_url, access_type, price")
      .eq("series_id", series.id)
      .eq("is_published", true)
      .order("episode_number"),
    supabase.rpc("series_episode_access", { p_series_id: series.id }),
    userId
      ? supabase
          .from("watch_progress")
          .select("episode_id, position_seconds, completion_percent, is_completed")
          .eq("series_id", series.id)
          .eq("user_id", userId)
          .order("updated_at", { ascending: false })
          .limit(1)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    userId
      ? supabase.from("favorites").select("id").eq("series_id", series.id).eq("user_id", userId).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  const episodeRows = unwrap(episodesResult, "series.episodes");
  const accessById = new Map(unwrap(accessResult, "series.access").map((a) => [a.episode_id, a.status]));
  if (progressResult.error) unwrap(progressResult, "series.progress");
  if (favoriteResult.error) unwrap(favoriteResult, "series.favorite");

  const episodes: EpisodeListItem[] = episodeRows.map((e) => ({
    id: e.id,
    number: e.episode_number,
    title: e.title,
    durationSeconds: e.duration_seconds,
    thumbnailUrl: e.thumbnail_url,
    accessType: e.access_type,
    price: e.price,
    access: toAccessStatus(accessById.get(e.id)),
  }));

  const last = progressResult.data;
  const resume = resolveResumeTarget(
    episodes,
    last
      ? {
          episodeId: last.episode_id,
          positionSeconds: Number(last.position_seconds),
          isCompleted: last.is_completed,
          completionPercent: last.completion_percent,
        }
      : null,
  );

  return { series, episodes, resume, isFavorite: Boolean(favoriteResult.data) };
}
