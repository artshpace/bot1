import { describe, expect, it } from "vitest";
import { orderByIds, resolveResumeTarget, seriesBadge, toAccessStatus, toSeriesCard } from "@/lib/data/mappers";

const episodes = [
  { id: "e1", number: 1 },
  { id: "e2", number: 2 },
  { id: "e3", number: 3 },
];

describe("toSeriesCard", () => {
  it("maps columns and orders genres by position", () => {
    const card = toSeriesCard({
      id: "s1",
      slug: "show",
      title: "Show",
      description: null,
      poster_url: "https://x/p.jpg",
      status: "ongoing",
      episodes_count: 5,
      views_count: 10,
      is_featured: false,
      published_at: null,
      series_genres: [
        { position: 1, genres: { id: "g2", name: "Комедия", slug: "comedy" } },
        { position: 0, genres: { id: "g1", name: "Драма", slug: "drama" } },
        { position: 2, genres: null },
      ],
    });
    expect(card.posterUrl).toBe("https://x/p.jpg");
    expect(card.genres.map((g) => g.slug)).toEqual(["drama", "comedy"]);
  });
});

describe("orderByIds", () => {
  it("restores ranking order and drops missing ids", () => {
    expect(orderByIds([{ id: "a" }, { id: "b" }], ["b", "x", "a"]).map((i) => i.id)).toEqual(["b", "a"]);
  });
});

describe("toAccessStatus", () => {
  it("treats unknown values as locked", () => {
    expect(toAccessStatus("ok")).toBe("ok");
    expect(toAccessStatus("weird")).toBe("locked");
    expect(toAccessStatus(undefined)).toBe("locked");
  });
});

describe("seriesBadge", () => {
  const now = new Date("2026-12-01T00:00:00Z");
  it("marks recently published series as new", () => {
    expect(seriesBadge({ publishedAt: "2026-11-25T00:00:00Z", viewsCount: 5000 }, now)).toBe("new");
  });
  it("marks well-watched older series as popular", () => {
    expect(seriesBadge({ publishedAt: "2026-01-01T00:00:00Z", viewsCount: 5000 }, now)).toBe("popular");
  });
  it("returns null otherwise", () => {
    expect(seriesBadge({ publishedAt: null, viewsCount: 3 }, now)).toBeNull();
  });
});

describe("resolveResumeTarget", () => {
  it("returns null without episodes", () => {
    expect(resolveResumeTarget([], null)).toBeNull();
  });
  it("starts from episode 1 for new viewers", () => {
    expect(resolveResumeTarget(episodes, null)).toEqual({ episodeId: "e1", episodeNumber: 1, positionSeconds: 0, isContinue: false });
  });
  it("continues an unfinished episode from its position", () => {
    expect(resolveResumeTarget(episodes, { episodeId: "e2", positionSeconds: 42, isCompleted: false, completionPercent: 40 })).toEqual({
      episodeId: "e2",
      episodeNumber: 2,
      positionSeconds: 42,
      isContinue: true,
    });
  });
  it("moves to the next episode after a finished one", () => {
    expect(resolveResumeTarget(episodes, { episodeId: "e2", positionSeconds: 100, isCompleted: false, completionPercent: 98 })?.episodeId).toBe("e3");
  });
  it("stays on the last episode when the series is finished", () => {
    expect(resolveResumeTarget(episodes, { episodeId: "e3", positionSeconds: 0, isCompleted: true })?.episodeId).toBe("e3");
  });
  it("falls back to the start when the episode was removed", () => {
    expect(resolveResumeTarget(episodes, { episodeId: "gone", positionSeconds: 5, isCompleted: false })?.isContinue).toBe(false);
  });
});
