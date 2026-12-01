import type { Metadata } from "next";
import { connection } from "next/server";
import { SearchX } from "lucide-react";
import { EmptyState } from "@/components/feedback/empty-state";
import { GenreChips } from "@/components/catalog/genre-chips";
import { SearchForm } from "@/components/catalog/search-form";
import { catalogHref } from "@/components/catalog/filter-link";
import { SeriesGrid } from "@/components/series/series-grid";
import { SetupNotice } from "@/components/setup-notice";
import { listGenres, listSeries } from "@/lib/data/catalog";
import { isSupabaseConfigured } from "@/lib/env";
import { normalizeSearchQuery } from "@/lib/search";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Поиск" };

const RESULT_LIMIT = 48;

export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  await connection();
  if (!isSupabaseConfigured()) {
    return <SetupNotice />;
  }

  const q = normalizeSearchQuery((await searchParams).q);
  const supabase = await createClient();

  return (
    <div className="mx-auto max-w-6xl px-4 pt-4">
      <h1 className="sr-only">Поиск</h1>
      <SearchForm action="/search" defaultValue={q} autoFocus={!q} />
      {q ? <SearchResults q={q} supabase={supabase} /> : <BrowseGenres supabase={supabase} />}
    </div>
  );
}

type Db = Awaited<ReturnType<typeof createClient>>;

async function SearchResults({ q, supabase }: { q: string; supabase: Db }) {
  const { items } = await listSeries({ search: q, sort: "popular", limit: RESULT_LIMIT }, supabase);
  if (items.length === 0) {
    return <EmptyState icon={SearchX} title="Ничего не найдено" description={`По запросу «${q}» сериалов нет. Попробуйте другое название.`} />;
  }
  return (
    <section className="mt-5" aria-label="Результаты поиска">
      <SeriesGrid items={items} />
    </section>
  );
}

async function BrowseGenres({ supabase }: { supabase: Db }) {
  const genres = await listGenres(supabase);
  return (
    <section className="mt-6">
      <h2 className="mb-3 text-sm font-semibold text-muted">Жанры</h2>
      <GenreChips genres={genres} allLabel="Весь каталог" hrefFor={(slug) => catalogHref({ genre: slug })} />
    </section>
  );
}
