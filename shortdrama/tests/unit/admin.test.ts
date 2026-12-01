import { describe, expect, it } from "vitest";
import { slugify, SLUG_RE } from "@/lib/admin/slug";
import { objectPath, pathFromPublicUrl, publicObjectUrl, uploadFileError } from "@/lib/admin/storage";
import { moveInOrder } from "@/lib/admin/order";
import {
  dbErrorMessage,
  episodeSchema,
  externalSourceSchema,
  homeSectionSchema,
  seriesSchema,
  storageSourceSchema,
} from "@/lib/admin/schemas";

const S = "11111111-1111-4111-8111-111111111111";
const E = "22222222-2222-4222-8222-222222222222";

describe("slugify", () => {
  it.each([
    ["Невеста миллиардера", "nevesta-milliardera"],
    ["Тайна старого дома!", "tayna-starogo-doma"],
    ["  Щука & Ёжик 2 ", "shchuka-ezhik-2"],
    ["Café Noir", "cafe-noir"],
    ["!!!", ""],
  ])("%s → %s", (input, expected) => {
    expect(slugify(input)).toBe(expected);
  });

  it("produces DB-valid slugs within the length limit", () => {
    const slug = slugify("очень ".repeat(40));
    expect(slug.length).toBeLessThanOrEqual(80);
    expect(SLUG_RE.test(slug)).toBe(true);
  });
});

describe("storage helpers", () => {
  const base = "https://abc.supabase.co";
  it("round-trips public URLs", () => {
    const url = publicObjectUrl(base, "posters", `${S}/1.webp`);
    expect(url).toBe(`${base}/storage/v1/object/public/posters/${S}/1.webp`);
    expect(pathFromPublicUrl(base, "posters", url)).toBe(`${S}/1.webp`);
  });
  it("ignores foreign URLs", () => {
    expect(pathFromPublicUrl(base, "posters", "https://evil.example/storage/v1/object/public/posters/x.jpg")).toBeNull();
    expect(pathFromPublicUrl(base, "posters", `${base}/storage/v1/object/public/thumbnails/x.jpg`)).toBeNull();
    expect(pathFromPublicUrl(base, "posters", null)).toBeNull();
  });
  it("builds object paths and validates files", () => {
    expect(objectPath(`${S}/${E}`, "video/mp4", 7)).toBe(`${S}/${E}/7.mp4`);
    expect(uploadFileError("videos", { type: "video/mp4", size: 10 })).toBeNull();
    expect(uploadFileError("videos", { type: "video/x-matroska", size: 10 })).toMatch(/MP4/);
    expect(uploadFileError("posters", { type: "image/png", size: 6 * 1024 * 1024 })).toMatch(/5 МБ/);
  });
});

describe("moveInOrder", () => {
  it("swaps neighbours and ignores edges", () => {
    expect(moveInOrder(["a", "b", "c"], "b", "up")).toEqual(["b", "a", "c"]);
    expect(moveInOrder(["a", "b", "c"], "b", "down")).toEqual(["a", "c", "b"]);
    expect(moveInOrder(["a", "b"], "a", "up")).toEqual(["a", "b"]);
    expect(moveInOrder(["a", "b"], "x", "down")).toEqual(["a", "b"]);
  });
});

describe("admin schemas", () => {
  it("parses a series form", () => {
    const r = seriesSchema.parse({
      title: " Шоу ",
      slug: "Show-1",
      description: "  ",
      status: "ongoing",
      is_published: "on",
      is_featured: null,
      genreIds: [S],
    });
    expect(r).toEqual({ title: "Шоу", slug: "show-1", description: null, status: "ongoing", is_published: true, is_featured: false, genreIds: [S] });
    expect(seriesSchema.safeParse({ ...r, slug: "bad slug" }).success).toBe(false);
  });

  it("requires a price for coin episodes", () => {
    const base = { episode_number: "4", title: "", description: "", duration_seconds: "90", access_type: "coins", price: "0", is_published: "on" };
    expect(episodeSchema.safeParse(base).success).toBe(false);
    expect(episodeSchema.parse({ ...base, price: "15" })).toMatchObject({ episode_number: 4, price: 15, title: null, is_published: true });
  });

  it("accepts only https external sources", () => {
    expect(externalSourceSchema.safeParse({ kind: "hls", url: "https://cdn.example/a.m3u8" }).success).toBe(true);
    expect(externalSourceSchema.safeParse({ kind: "external", url: "http://cdn.example/a.mp4" }).success).toBe(false);
    expect(externalSourceSchema.safeParse({ kind: "external", url: "javascript:alert(1)" }).success).toBe(false);
  });

  it("validates uploaded video paths", () => {
    const ok = { storagePath: `${S}/${E}/123.mp4`, mimeType: "video/mp4", sizeBytes: 10, durationSeconds: 75 };
    expect(storageSourceSchema.safeParse(ok).success).toBe(true);
    expect(storageSourceSchema.safeParse({ ...ok, storagePath: `../${E}/x.mp4` }).success).toBe(false);
  });

  it("requires a genre only for genre sections", () => {
    expect(homeSectionSchema.safeParse({ title: "Драма", kind: "genre", genre_id: "", item_limit: "12" }).success).toBe(false);
    expect(homeSectionSchema.safeParse({ title: "Драма", kind: "genre", genre_id: S, item_limit: "12" }).success).toBe(true);
    expect(homeSectionSchema.safeParse({ title: "Топ", kind: "popular", genre_id: S, item_limit: "12" }).success).toBe(false);
  });

  it("maps database errors", () => {
    expect(dbErrorMessage({ code: "23505" }, "series")).toMatch(/slug/);
    expect(dbErrorMessage({ code: "23505" }, "episode")).toMatch(/номером/);
    expect(dbErrorMessage({ code: "XX000", message: "secret internals" })).not.toMatch(/secret/);
  });
});
