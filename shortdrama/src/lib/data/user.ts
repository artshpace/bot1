import "server-only";
import { createClient } from "@/lib/supabase/server";
import { SERIES_CARD_SELECT, toSeriesCard } from "./mappers";
import { getSeriesByIds } from "./catalog";
import { unwrap } from "./errors";
import type { SeriesCard } from "./types";

type SupabaseServer = Awaited<ReturnType<typeof createClient>>;

export type HistoryItem = {
  series: SeriesCard;
  episodeId: string;
  episodeNumber: number;
  completionPercent: number;
  isCompleted: boolean;
  updatedAt: string;
};

/** Latest progress per series for the current user (RLS scopes it to auth.uid()). */
export async function getWatchHistory(limit: number, supabase?: SupabaseServer): Promise<HistoryItem[]> {
  const db = supabase ?? (await createClient());
  const progress = unwrap(await db.rpc("get_continue_watching", { p_limit: limit }), "history");
  const cards = await getSeriesByIds(progress.map((p) => p.series_id), db);
  const byId = new Map(cards.map((c) => [c.id, c]));
  return progress.flatMap((p) => {
    const series = byId.get(p.series_id);
    return series
      ? [
          {
            series,
            episodeId: p.episode_id,
            episodeNumber: p.episode_number,
            completionPercent: p.completion_percent,
            isCompleted: p.is_completed,
            updatedAt: p.updated_at,
          },
        ]
      : [];
  });
}

export async function getFavorites(userId: string, limit = 100): Promise<SeriesCard[]> {
  const supabase = await createClient();
  const rows = unwrap(
    await supabase
      .from("favorites")
      .select(`created_at, series(${SERIES_CARD_SELECT})`)
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(limit),
    "favorites",
  );
  // Series unpublished after being favourited come back as null (RLS) and are skipped.
  return rows.flatMap((row) => (row.series ? [toSeriesCard(row.series as Parameters<typeof toSeriesCard>[0])] : []));
}

export async function getWalletBalance(userId: string): Promise<number> {
  const supabase = await createClient();
  const { data } = await supabase.from("user_wallets").select("balance").eq("user_id", userId).maybeSingle();
  return data?.balance ?? 0;
}
