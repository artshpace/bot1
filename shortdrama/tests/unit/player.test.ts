import { describe, expect, it } from "vitest";
import {
  completionPercent,
  endAction,
  formatClock,
  getNeighbors,
  isFinished,
  resolveStartPosition,
  swipeDirection,
} from "@/lib/player/logic";
import type { PlayerEpisode } from "@/lib/player/types";

const ep = (id: string, number: number, access: PlayerEpisode["access"] = "ok"): PlayerEpisode => ({
  id,
  number,
  title: null,
  durationSeconds: 90,
  thumbnailUrl: null,
  accessType: access === "ok" ? "free" : "locked",
  price: 0,
  access,
});
const list = [ep("a", 1), ep("b", 2), ep("c", 3, "locked")];

describe("progress math", () => {
  it("computes completion percent safely", () => {
    expect(completionPercent(45, 90)).toBe(50);
    expect(completionPercent(100, 90)).toBe(100);
    expect(completionPercent(10, 0)).toBe(0);
    expect(completionPercent(10, Number.NaN)).toBe(0);
  });
  it("detects finished episodes", () => {
    expect(isFinished(86, 90)).toBe(true);
    expect(isFinished(60, 90)).toBe(false);
    expect(isFinished(5, 0)).toBe(false);
  });
});

describe("resolveStartPosition", () => {
  it("resumes the saved episode a second earlier", () => {
    expect(resolveStartPosition({ episodeId: "a", positionSeconds: 40, completionPercent: 44 }, "a", 90)).toBe(39);
  });
  it("starts over for other episodes, finished or barely started ones", () => {
    expect(resolveStartPosition({ episodeId: "a", positionSeconds: 40, completionPercent: 44 }, "b")).toBe(0);
    expect(resolveStartPosition({ episodeId: "a", positionSeconds: 89, completionPercent: 99 }, "a")).toBe(0);
    expect(resolveStartPosition({ episodeId: "a", positionSeconds: 2, completionPercent: 2 }, "a")).toBe(0);
    expect(resolveStartPosition(null, "a")).toBe(0);
  });
});

describe("navigation", () => {
  it("finds neighbours", () => {
    expect(getNeighbors(list, "b")).toMatchObject({ index: 1, prev: { id: "a" }, next: { id: "c" } });
    expect(getNeighbors(list, "a").prev).toBeNull();
    expect(getNeighbors(list, "zzz")).toEqual({ index: -1, prev: null, next: null });
  });
  it("decides what happens after an episode", () => {
    expect(endAction(list, "a")).toMatchObject({ type: "countdown", next: { id: "b" } });
    expect(endAction(list, "b")).toMatchObject({ type: "locked", next: { id: "c" } });
    expect(endAction(list, "c")).toEqual({ type: "finished" });
  });
  it("interprets swipes", () => {
    expect(swipeDirection(0, -120)).toBe("next");
    expect(swipeDirection(5, 100)).toBe("prev");
    expect(swipeDirection(0, 20)).toBeNull();
    expect(swipeDirection(150, -90)).toBeNull();
  });
});

describe("formatClock", () => {
  it("formats seconds", () => {
    expect(formatClock(0)).toBe("0:00");
    expect(formatClock(125.7)).toBe("2:05");
    expect(formatClock(Number.NaN)).toBe("0:00");
  });
});
