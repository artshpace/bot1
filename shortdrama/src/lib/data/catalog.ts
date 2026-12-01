import "server-only";
import { createClient } from "@/lib/supabase/server";
import { escapeLikePattern } from "@/lib/search";
import { SERIES_CARD_SELECT, orderByIds, toSeriesCard } from "./mappers";
import { unwrap } from "./errors";
import type { CatalogSort, GenreRef, SeriesCard } from "./types";

type SupabaseServer = Awaited<ReturnType<typeof createClient>>;

export async function listGenres(supabase?: SupabaseServer): Promise<GenreRef[]> {
  const db = supabase ?? (await createClient());
  return unwrap(await db.from("genres").select("id, name, slug").order("sort_order").order("name"), "listGenres");
}

export type SeriesQuery = {
  sort?: CatalogSort | "default";
  genreId?: string | null;
  search?: string;
  featuredOnly?: boolean;
  limit?: number;
  offset?: number;
};

export const CATALOG_PAGE_SIZE = 24;

/** Published series (RLS hides drafts) with filters, sorting and paging. */
export async function listSeries(
  query: SeriesQuery = {},
  supabase?: SupabaseServer,
): Promise<{ items: SeriesCard[]; total: number }> {
  const db = supabase ?? (await createClient());
  const limit = query.limit ?? CATALOG_PAGE_SIZE;
  const offset = query.offset ?? 0;

  // A second, inner-joined embedding is used purely for filtering by genre, so
  // the displayed genre list stays complete.
  const select = query.genreId ? `${SERIES_CARD_SELECT}, genre_filter:series_genres!inner(genre_id)` : SERIES_CARD_SELECT;
  let request = db.from("series").select(select, { count: "exact" }).eq("is_published", true);

  if (query.genreId) {
    request = request.eq("genre_filter.genre_id", query.genreId);
  }
  if (query.search) {
    request = request.ilike("title", `%${escapeLikePattern(query.search)}%`);
  }
  if (query.featuredOnly) {
    request = request.eq("is_featured", true);
  }

  switch (query.sort ?? "default") {
    case "popular":
      request = request.order("views_count", { ascending: false });
      break;
    case "new":
      request = request.order("published_at", { ascending: false, nullsFirst: false });
      break;
    default:
      request = request.order("sort_order").order("published_at", { ascending: false, nullsFirst: false });
  }

  const { data, error, count } = await request.order("id").range(offset, offset + limit - 1);
  const rows = unwrap({ data, error }, "listSeries");
  return { items: rows.map((row) => toSeriesCard(row as unknown as Parameters<typeof toSeriesCard>[0])), total: count ?? rows.length };
}

/** Fetches series by id, preserving the given order. */
export async function getSeriesByIds(ids: string[], supabase?: SupabaseServer): Promise<SeriesCard[]> {
  if (ids.length === 0) {
    return [];
  }
  const db = supabase ?? (await createClient());
  const rows = unwrap(await db.from("series").select(SERIES_CARD_SELECT).in("id", ids), "getSeriesByIds");
  return orderByIds(rows.map(toSeriesCard), ids);
}
