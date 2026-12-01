import { normalizeSearchQuery } from "@/lib/search";
import { CATALOG_SORTS, type CatalogSort } from "./types";

export const CATALOG_MAX_PAGE = 20;

type RawParams = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** Validates untrusted catalog URL parameters, falling back to defaults. */
export function parseCatalogParams(raw: RawParams): { q: string; genre: string | null; sort: CatalogSort; page: number } {
  const sortRaw = first(raw.sort);
  const sort: CatalogSort = CATALOG_SORTS.includes(sortRaw as CatalogSort) ? (sortRaw as CatalogSort) : "popular";

  const genreRaw = first(raw.genre)?.trim().toLowerCase();
  const genre = genreRaw && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(genreRaw) && genreRaw.length <= 60 ? genreRaw : null;

  const pageNum = Number.parseInt(first(raw.page) ?? "1", 10);
  const page = Number.isFinite(pageNum) ? Math.min(Math.max(pageNum, 1), CATALOG_MAX_PAGE) : 1;

  return { q: normalizeSearchQuery(raw.q), genre, sort, page };
}
