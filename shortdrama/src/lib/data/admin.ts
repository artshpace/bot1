import "server-only";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Enums, Json, Tables } from "@/types/database";
import { unwrap } from "./errors";

/*
 * All reads run under the admin's JWT; RLS exposes drafts only to admins.
 * Layouts render in parallel with pages, so every function checks the role
 * itself before querying (getCurrentUser is cached per request).
 */
async function adminDb() {
  await requireAdmin();
  return createClient();
}

export type AdminSeriesRow = Pick<
  Tables<"series">,
  "id" | "slug" | "title" | "poster_url" | "status" | "is_published" | "is_featured" | "views_count" | "episodes_count"
> & { totalEpisodes: number };

export async function adminListSeries(): Promise<AdminSeriesRow[]> {
  const supabase = await adminDb();
  const [series, episodes] = await Promise.all([
    supabase
      .from("series")
      .select("id, slug, title, poster_url, status, is_published, is_featured, views_count, episodes_count")
      .order("sort_order")
      .order("created_at", { ascending: false }),
    // Plain column read instead of an aggregate (aggregates may be disabled in PostgREST).
    supabase.from("episodes").select("series_id"),
  ]);
  const totals = new Map<string, number>();
  for (const e of unwrap(episodes, "adminListSeries.episodes")) {
    totals.set(e.series_id, (totals.get(e.series_id) ?? 0) + 1);
  }
  return unwrap(series, "adminListSeries").map((row) => ({ ...row, totalEpisodes: totals.get(row.id) ?? 0 }));
}

export type AdminEpisodeRow = Pick<
  Tables<"episodes">,
  "id" | "episode_number" | "title" | "duration_seconds" | "access_type" | "price" | "is_published" | "views_count" | "thumbnail_url"
> & { source: { kind: Enums<"video_source_kind">; storage_path: string | null; external_url: string | null } | null };

export type AdminSeriesDetail = {
  series: Tables<"series">;
  genreIds: string[];
  episodes: AdminEpisodeRow[];
};

export async function adminGetSeries(seriesId: string): Promise<AdminSeriesDetail | null> {
  const supabase = await adminDb();
  const { data: series, error } = await supabase.from("series").select("*").eq("id", seriesId).maybeSingle();
  if (error) unwrap({ data: null, error }, "adminGetSeries");
  if (!series) return null;

  const [genres, episodes] = await Promise.all([
    supabase.from("series_genres").select("genre_id, position").eq("series_id", seriesId).order("position"),
    supabase
      .from("episodes")
      .select("id, episode_number, title, duration_seconds, access_type, price, is_published, views_count, thumbnail_url, episode_sources(kind, storage_path, external_url)")
      .eq("series_id", seriesId)
      .order("episode_number"),
  ]);

  return {
    series,
    genreIds: unwrap(genres, "adminGetSeries.genres").map((g) => g.genre_id),
    episodes: unwrap(episodes, "adminGetSeries.episodes").map(({ episode_sources, ...e }) => ({
      ...e,
      source: (Array.isArray(episode_sources) ? episode_sources[0] : episode_sources) ?? null,
    })),
  };
}

export type AdminEpisodeDetail = {
  episode: Tables<"episodes">;
  series: Pick<Tables<"series">, "id" | "title">;
  source: Pick<Tables<"episode_sources">, "kind" | "storage_path" | "external_url" | "mime_type" | "size_bytes"> | null;
  siblings: { id: string; episode_number: number }[];
};

export async function adminGetEpisode(episodeId: string): Promise<AdminEpisodeDetail | null> {
  const supabase = await adminDb();
  const { data: episode, error } = await supabase.from("episodes").select("*, series(id, title)").eq("id", episodeId).maybeSingle();
  if (error) unwrap({ data: null, error }, "adminGetEpisode");
  if (!episode || !episode.series) return null;

  const [source, siblings] = await Promise.all([
    supabase.from("episode_sources").select("kind, storage_path, external_url, mime_type, size_bytes").eq("episode_id", episodeId).maybeSingle(),
    supabase.from("episodes").select("id, episode_number").eq("series_id", episode.series_id).order("episode_number"),
  ]);
  const { series, ...rest } = episode;
  return {
    episode: rest,
    series,
    source: source.data ?? null,
    siblings: unwrap(siblings, "adminGetEpisode.siblings"),
  };
}

export async function adminNextEpisodeNumber(seriesId: string): Promise<number> {
  const supabase = await adminDb();
  const { data } = await supabase
    .from("episodes")
    .select("episode_number")
    .eq("series_id", seriesId)
    .order("episode_number", { ascending: false })
    .limit(1)
    .maybeSingle();
  return (data?.episode_number ?? 0) + 1;
}

export async function adminListGenres() {
  const supabase = await adminDb();
  return unwrap(await supabase.from("genres").select("id, name, slug, sort_order").order("sort_order").order("name"), "adminListGenres");
}

export type AdminHomeSection = Tables<"home_sections"> & {
  genre: { name: string } | null;
  items: { series_id: string; title: string }[];
};

export async function adminListHomeSections(): Promise<AdminHomeSection[]> {
  const supabase = await adminDb();
  const rows = unwrap(
    await supabase
      .from("home_sections")
      .select("*, genres(name), home_section_items(series_id, sort_order, series(title))")
      .order("sort_order")
      .order("created_at"),
    "adminListHomeSections",
  );
  return rows.map(({ genres, home_section_items, ...section }) => ({
    ...section,
    genre: genres ?? null,
    items: [...(home_section_items ?? [])]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((i) => ({ series_id: i.series_id, title: i.series?.title ?? "—" })),
  }));
}

export type AdminUserRow = Awaited<ReturnType<typeof adminListUsers>>["users"][number];
export const ADMIN_USERS_PAGE_SIZE = 50;

export async function adminListUsers(search: string, page: number) {
  const supabase = await adminDb();
  const rows = unwrap(
    await supabase.rpc("admin_list_users", {
      p_search: search || null,
      p_limit: ADMIN_USERS_PAGE_SIZE,
      p_offset: (page - 1) * ADMIN_USERS_PAGE_SIZE,
    }),
    "adminListUsers",
  );
  return { users: rows, total: rows[0]?.total_count ?? 0 };
}

export type DashboardStats = {
  users_total: number;
  users_last_7d: number;
  views_total: number;
  views_last_7d: number;
  completed_views: number;
  series_total: number;
  series_published: number;
  episodes_total: number;
  top_series: { id: string; title: string; views_count: number }[];
  top_episodes: { id: string; episode_number: number; views_count: number; series_id: string; series_title: string; completed_views: number }[];
};

export async function adminDashboardStats(): Promise<DashboardStats> {
  const supabase = await adminDb();
  const data = unwrap(await supabase.rpc("admin_dashboard_stats"), "adminDashboardStats") as Json;
  return data as unknown as DashboardStats;
}
