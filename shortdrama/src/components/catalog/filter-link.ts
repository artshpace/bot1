export type CatalogParams = {
  genre?: string | null;
  sort?: string | null;
  q?: string | null;
  page?: number | null;
};

/** Builds a /catalog URL; empty values and defaults are omitted. */
export function catalogHref(params: CatalogParams): string {
  const search = new URLSearchParams();
  if (params.q) search.set("q", params.q);
  if (params.genre) search.set("genre", params.genre);
  if (params.sort && params.sort !== "popular") search.set("sort", params.sort);
  if (params.page && params.page > 1) search.set("page", String(params.page));
  const qs = search.toString();
  return qs ? `/catalog?${qs}` : "/catalog";
}
