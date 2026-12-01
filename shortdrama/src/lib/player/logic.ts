import type { PlayerEpisode, SavedPosition } from "./types";

/** Share of an episode that counts as "watched to the end". */
export const COMPLETION_THRESHOLD = 0.95;
/** Delay before the next episode starts automatically, seconds. */
export const AUTOPLAY_DELAY_SECONDS = 3;
/** How often progress is persisted while playing, ms. */
export const PROGRESS_SAVE_INTERVAL_MS = 10_000;

export function completionPercent(position: number, duration: number): number {
  if (!Number.isFinite(duration) || duration <= 0 || !Number.isFinite(position)) return 0;
  return Math.round(Math.min(1, Math.max(0, position / duration)) * 100);
}

export function isFinished(position: number, duration: number): boolean {
  if (!Number.isFinite(duration) || duration <= 0) return false;
  return position / duration >= COMPLETION_THRESHOLD || duration - position < 1.5;
}

/**
 * Where to start an episode: resume an unfinished saved position (a second
 * earlier for context), otherwise from the beginning.
 */
export function resolveStartPosition(saved: SavedPosition | null, episodeId: string, duration?: number): number {
  if (!saved || saved.episodeId !== episodeId) return 0;
  if (saved.completionPercent >= COMPLETION_THRESHOLD * 100 || saved.positionSeconds < 3) return 0;
  const start = Math.max(0, saved.positionSeconds - 1);
  if (duration && Number.isFinite(duration) && isFinished(start, duration)) return 0;
  return start;
}

export function getNeighbors<T extends Pick<PlayerEpisode, "id">>(episodes: T[], currentId: string) {
  const index = episodes.findIndex((e) => e.id === currentId);
  return {
    index,
    prev: index > 0 ? episodes[index - 1] : null,
    next: index >= 0 && index < episodes.length - 1 ? episodes[index + 1] : null,
  };
}

export type EndAction = { type: "countdown"; next: PlayerEpisode } | { type: "locked"; next: PlayerEpisode } | { type: "finished" };

/** What happens when an episode ends: count down to the next one, show its lock screen, or finish. */
export function endAction(episodes: PlayerEpisode[], currentId: string): EndAction {
  const { next } = getNeighbors(episodes, currentId);
  if (!next) return { type: "finished" };
  return next.access === "ok" ? { type: "countdown", next } : { type: "locked", next };
}

export function formatClock(totalSeconds: number): string {
  const s = Number.isFinite(totalSeconds) ? Math.max(0, Math.floor(totalSeconds)) : 0;
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Vertical swipe → navigation direction (null for taps and horizontal moves). */
export function swipeDirection(dx: number, dy: number, threshold = 70): "next" | "prev" | null {
  if (Math.abs(dy) < threshold || Math.abs(dy) < Math.abs(dx) * 1.5) return null;
  return dy < 0 ? "next" : "prev";
}
