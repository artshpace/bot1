"use client";

import { createClient } from "@/lib/supabase/client";
import { writeLocalProgress } from "@/lib/progress/local";
import { LOCAL_PROGRESS_EVENT } from "@/hooks/use-local-progress";
import type { PlaybackSource } from "./types";

const SOURCE_CACHE_TTL_MS = 20 * 60 * 1000;
const sourceCache = new Map<string, { at: number; promise: Promise<PlaybackSource> }>();

/** Fetches (and briefly caches) the playback source of an episode. */
export function fetchEpisodeSource(episodeId: string, { fresh = false } = {}): Promise<PlaybackSource> {
  const cached = sourceCache.get(episodeId);
  if (!fresh && cached && Date.now() - cached.at < SOURCE_CACHE_TTL_MS) {
    return cached.promise;
  }
  const promise = fetch(`/api/episodes/${episodeId}/source`, { cache: "no-store" })
    .then(async (res) => {
      const body = (await res.json().catch(() => null)) as PlaybackSource | null;
      return body && typeof body.status === "string" ? body : ({ status: "error" } as const);
    })
    .catch(() => ({ status: "error" }) as const);
  sourceCache.set(episodeId, { at: Date.now(), promise });
  // Failed lookups are not cached, so "retry" really retries.
  promise.then((s) => s.status === "error" && sourceCache.delete(episodeId));
  return promise;
}

export function primeEpisodeSource(episodeId: string, source: PlaybackSource) {
  if (source.status === "ok") {
    sourceCache.set(episodeId, { at: Date.now(), promise: Promise.resolve(source) });
  }
}

export type ProgressInput = {
  userId: string | null;
  seriesId: string;
  episodeId: string;
  episodeNumber: number;
  positionSeconds: number;
  completionPercent: number;
  completed: boolean;
};

/** Persists progress: database for signed-in users, localStorage for guests. Never throws. */
export async function saveProgress(input: ProgressInput): Promise<void> {
  const position = Math.round(input.positionSeconds * 100) / 100;
  if (!input.userId) {
    writeLocalProgress(input.seriesId, {
      episodeId: input.episodeId,
      episodeNumber: input.episodeNumber,
      positionSeconds: position,
      completionPercent: input.completed ? 100 : input.completionPercent,
      updatedAt: new Date().toISOString(),
    });
    window.dispatchEvent(new Event(LOCAL_PROGRESS_EVENT));
    return;
  }
  const { error } = await createClient()
    .from("watch_progress")
    .upsert(
      {
        user_id: input.userId,
        series_id: input.seriesId,
        episode_id: input.episodeId,
        position_seconds: position,
        completion_percent: input.completed ? 100 : input.completionPercent,
        is_completed: input.completed,
      },
      { onConflict: "user_id,episode_id" },
    );
  if (error) console.warn("saveProgress failed", error.code);
}

/** Registers a view for statistics; returns its id (or null on failure). */
export async function recordView(episodeId: string): Promise<string | null> {
  const { data, error } = await createClient().rpc("record_episode_view", { p_episode_id: episodeId });
  if (error) {
    console.warn("recordView failed", error.code);
    return null;
  }
  return data;
}

export async function completeView(viewId: string): Promise<void> {
  const { error } = await createClient().rpc("complete_episode_view", { p_view_id: viewId });
  if (error) console.warn("completeView failed", error.code);
}
