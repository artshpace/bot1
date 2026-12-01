import { describe, expect, it } from "vitest";
import { parseLocalProgress, upsertLocalProgress } from "@/lib/progress/local";

const entry = (updatedAt: string) => ({ episodeId: "e", episodeNumber: 1, positionSeconds: 1, completionPercent: 1, updatedAt });

describe("local progress", () => {
  it("ignores corrupted storage", () => {
    expect(parseLocalProgress("{not json")).toEqual({});
    expect(parseLocalProgress("[1,2]")).toEqual({});
    expect(parseLocalProgress(JSON.stringify({ a: { episodeId: 1 }, b: entry("2026-01-01") }))).toEqual({ b: entry("2026-01-01") });
  });

  it("keeps only the most recent 50 series", () => {
    let store = {};
    for (let i = 0; i < 60; i++) {
      store = upsertLocalProgress(store, `s${i}`, entry(`2026-01-01T00:00:${String(i).padStart(2, "0")}Z`));
    }
    const keys = Object.keys(store);
    expect(keys).toHaveLength(50);
    expect(keys).toContain("s59");
    expect(keys).not.toContain("s0");
  });
});
