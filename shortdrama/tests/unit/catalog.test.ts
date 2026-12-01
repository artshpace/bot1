import { describe, expect, it } from "vitest";
import { parseCatalogParams, CATALOG_MAX_PAGE } from "@/lib/data/catalog-params";
import { catalogHref } from "@/components/catalog/filter-link";
import { episodeAccessLabel } from "@/components/series/episode-access";
import { isNavItemActive } from "@/components/layout/nav-items";
import { escapeLikePattern, normalizeSearchQuery } from "@/lib/search";
import { formatDuration, formatEpisodesCount } from "@/lib/format";

describe("parseCatalogParams", () => {
  it("applies defaults", () => {
    expect(parseCatalogParams({})).toEqual({ q: "", genre: null, sort: "popular", page: 1 });
  });
  it("accepts valid values", () => {
    expect(parseCatalogParams({ q: "  Love   story ", genre: "sci-fi", sort: "new", page: "3" })).toEqual({
      q: "Love story",
      genre: "sci-fi",
      sort: "new",
      page: 3,
    });
  });
  it("rejects malformed values", () => {
    expect(parseCatalogParams({ genre: "drama'--", sort: "views_count", page: "-4" })).toEqual({
      q: "",
      genre: null,
      sort: "popular",
      page: 1,
    });
    expect(parseCatalogParams({ page: "9999" }).page).toBe(CATALOG_MAX_PAGE);
    expect(parseCatalogParams({ page: "abc" }).page).toBe(1);
  });
  it("uses the first value of repeated params", () => {
    expect(parseCatalogParams({ sort: ["new", "popular"] }).sort).toBe("new");
  });
});

describe("catalogHref", () => {
  it("omits defaults", () => {
    expect(catalogHref({ sort: "popular", page: 1 })).toBe("/catalog");
  });
  it("encodes filters", () => {
    expect(catalogHref({ q: "кот & пёс", genre: "drama", sort: "new", page: 2 })).toBe(
      "/catalog?q=%D0%BA%D0%BE%D1%82+%26+%D0%BF%D1%91%D1%81&genre=drama&sort=new&page=2",
    );
  });
});

describe("search helpers", () => {
  it("escapes LIKE wildcards", () => {
    expect(escapeLikePattern("100%_a\\b")).toBe("100\\%\\_a\\\\b");
  });
  it("limits query length", () => {
    expect(normalizeSearchQuery("x".repeat(200))).toHaveLength(80);
    expect(normalizeSearchQuery(undefined)).toBe("");
  });
});

describe("format", () => {
  it("pluralises episodes in Russian", () => {
    expect(formatEpisodesCount(1)).toBe("1 серия");
    expect(formatEpisodesCount(3)).toBe("3 серии");
    expect(formatEpisodesCount(5)).toBe("5 серий");
    expect(formatEpisodesCount(21)).toBe("21 серия");
  });
  it("formats durations", () => {
    expect(formatDuration(75)).toBe("1:15");
    expect(formatDuration(9.6)).toBe("0:10");
  });
});

describe("episodeAccessLabel", () => {
  it("describes availability", () => {
    expect(episodeAccessLabel({ access: "ok", accessType: "free", price: 0 })).toEqual({ label: "Бесплатно", locked: false });
    expect(episodeAccessLabel({ access: "ok", accessType: "coins", price: 5 })).toEqual({ label: "Доступно", locked: false });
    expect(episodeAccessLabel({ access: "locked", accessType: "coins", price: 5 })).toEqual({ label: "5 монет", locked: true });
    expect(episodeAccessLabel({ access: "login_required", accessType: "subscription", price: 0 }).locked).toBe(true);
  });
});

describe("isNavItemActive", () => {
  it("matches home exactly and sections by prefix", () => {
    expect(isNavItemActive("/", "/")).toBe(true);
    expect(isNavItemActive("/catalog", "/")).toBe(false);
    expect(isNavItemActive("/profile/settings", "/profile")).toBe(true);
  });
});
