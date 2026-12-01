import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/feedback/empty-state";
import { GenreChips } from "@/components/catalog/genre-chips";
import { SearchForm } from "@/components/catalog/search-form";
import { SortTabs } from "@/components/catalog/sort-tabs";
import { catalogHref } from "@/components/catalog/filter-link";
import { SeriesGrid } from "@/components/series/series-grid";
import { SetupNotice } from "@/components/setup-notice";
import { CATALOG_PAGE_SIZE, listGenres, listSeries } from "@/lib/data/catalog";
import { parseCatalogParams } from "@/lib/data/catalog-params";
import { isSupabaseConfigured } from "@/lib/env";
import { pluralRu } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Каталог" };

export default async function CatalogPage({ searchParams }: PageProps<"/catalog">) {
  await connection();
  if (!isSupabaseConfigured()) {
    return <SetupNotice />;
  }

  const params = parseCatalogParams(await searchParams);
  const supabase = await createClient();
  const genres = await listGenres(supabase);
  const genre = params.genre ? (genres.find((g) => g.slug === params.genre) ?? null) : null;

  // "Load more" renders all pages up to the requested one so the list is a
  // plain, shareable URL that also works without JavaScript.
  const { items, total } = await listSeries(
    { sort: params.sort, genreId: genre?.id, search: params.q, limit: params.page * CATALOG_PAGE_SIZE },
    supabase,
  );
  const current = { genre: genre?.slug ?? null, sort: params.sort, q: params.q || null };

  return (
    <div className="mx-auto max-w-6xl px-4 pt-4">
      <h1 className="sr-only">Каталог сериалов</h1>
      <SearchForm action="/catalog" defaultValue={params.q} hidden={{ genre: genre?.slug, sort: params.sort }} />

      <div className="mt-4">
        <GenreChips genres={genres} activeSlug={genre?.slug ?? null} hrefFor={(slug) => catalogHref({ ...current, genre: slug })} />
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <SortTabs active={params.sort} hrefFor={(sort) => catalogHref({ ...current, sort })} />
        <p className="text-sm text-muted" aria-live="polite">
          {total} {pluralRu(total, ["сериал", "сериала", "сериалов"])}
        </p>
      </div>

      <div className="mt-5">
        {items.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="Ничего не найдено"
            description={params.q ? `По запросу «${params.q}» сериалов нет.` : "В этом жанре пока нет сериалов."}
            action={
              <Button asChild variant="secondary">
                <Link href="/catalog">Сбросить фильтры</Link>
              </Button>
            }
          />
        ) : (
          <SeriesGrid items={items} />
        )}
      </div>

      {items.length < total && (
        <div className="mt-8 flex justify-center">
          <Button asChild variant="secondary">
            <Link href={catalogHref({ ...current, page: params.page + 1 })} scroll={false}>
              Показать ещё
            </Link>
          </Button>
        </div>
      )}
    </div>
  );
}
