import "server-only";
import { createClient } from "@/lib/supabase/server";
import { ROUTES } from "@/lib/routes";
import { SERIES_CARD_SELECT, toSeriesCard } from "./mappers";
import { getSeriesByIds, listSeries } from "./catalog";
import { unwrap } from "./errors";
import type { ContinueWatchingItem, HomeSection, SeriesCard } from "./types";
import type { Tables } from "@/types/database";

type SupabaseServer = Awaited<ReturnType<typeof createClient>>;
type SectionRow = Pick<Tables<"home_sections">, "id" | "title" | "kind" | "genre_id" | "item_limit"> & {
  genres: { slug: string } | null;
};

/**
 * Builds the home page from admin-configured sections. Each section is one
 * query, all run in parallel; empty sections are dropped.
 */
export async function getHomeFeed(userId: string | null): Promise<HomeSection[]> {
  const supabase = await createClient();
  const sections = unwrap(
    await supabase
      .from("home_sections")
      .select("id, title, kind, genre_id, item_limit, genres(slug)")
      .eq("is_active", true)
      .order("sort_order"),
    "getHomeFeed.sections",
  ) as SectionRow[];

  const resolved = await Promise.all(sections.map((section) => resolveSection(supabase, section, userId)));
  return resolved.filter((section): section is HomeSection => section !== null && section.items.length > 0);
}

async function resolveSection(db: SupabaseServer, section: SectionRow, userId: string | null): Promise<HomeSection | null> {
  const limit = section.item_limit;
  const series = (items: SeriesCard[], href: string | null): HomeSection => ({
    id: section.id,
    title: section.title,
    kind: "series",
    href,
    items,
  });

  switch (section.kind) {
    case "continue_watching": {
      if (!userId) {
        return null;
      }
      return { id: section.id, title: section.title, kind: "continue", href: null, items: await getContinueWatching(db, limit) };
    }
    case "popular":
      return series((await listSeries({ sort: "popular", limit }, db)).items, `${ROUTES.catalog}?sort=popular`);
    case "new":
      return series((await listSeries({ sort: "new", limit }, db)).items, `${ROUTES.catalog}?sort=new`);
    case "featured":
      return series((await listSeries({ featuredOnly: true, limit }, db)).items, null);
    case "genre":
      return series(
        (await listSeries({ genreId: section.genre_id, sort: "popular", limit }, db)).items,
        section.genres ? `${ROUTES.catalog}?genre=${section.genres.slug}` : null,
      );
    case "most_viewed": {
      const ranking = unwrap(await db.rpc("get_trending_series_ids", { p_days: 30, p_limit: limit }), "trending");
      const items = ranking.length
        ? await getSeriesByIds(ranking.map((r) => r.series_id), db)
        : (await listSeries({ sort: "popular", limit }, db)).items;
      return series(items, `${ROUTES.catalog}?sort=popular`);
    }
    case "recommended": {
      const rows = unwrap(
        await db
          .from("home_section_items")
          .select(`sort_order, series(${SERIES_CARD_SELECT})`)
          .eq("section_id", section.id)
          .order("sort_order")
          .limit(limit),
        "recommended",
      );
      return series(
        rows.flatMap((row) => (row.series ? [toSeriesCard(row.series as Parameters<typeof toSeriesCard>[0])] : [])),
        null,
      );
    }
  }
}

async function getContinueWatching(db: SupabaseServer, limit: number): Promise<ContinueWatchingItem[]> {
  const progress = unwrap(await db.rpc("get_continue_watching", { p_limit: limit }), "continueWatching");
  const cards = await getSeriesByIds(progress.map((p) => p.series_id), db);
  const byId = new Map(cards.map((card) => [card.id, card]));
  return progress.flatMap((p) => {
    const card = byId.get(p.series_id);
    return card
      ? [{ series: card, episodeId: p.episode_id, episodeNumber: p.episode_number, completionPercent: p.completion_percent }]
      : [];
  });
}
