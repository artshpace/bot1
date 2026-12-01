/**
 * Guest watch progress kept in localStorage (signed-in users use the database).
 * All access is wrapped: storage may be unavailable (private mode, quotas).
 */
export type LocalSeriesProgress = {
  episodeId: string;
  episodeNumber: number;
  positionSeconds: number;
  completionPercent: number;
  updatedAt: string;
};

export type LocalProgressStore = Record<string, LocalSeriesProgress>;

export const LOCAL_PROGRESS_KEY = "sd:progress:v1";
const MAX_SERIES = 50;

function isProgress(value: unknown): value is LocalSeriesProgress {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.episodeId === "string" &&
    typeof v.episodeNumber === "number" &&
    typeof v.positionSeconds === "number" &&
    typeof v.completionPercent === "number" &&
    typeof v.updatedAt === "string"
  );
}

export function parseLocalProgress(raw: string | null): LocalProgressStore {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return Object.fromEntries(Object.entries(parsed).filter(([, v]) => isProgress(v))) as LocalProgressStore;
  } catch {
    return {};
  }
}

/** Adds/updates one series and keeps only the most recent MAX_SERIES entries. */
export function upsertLocalProgress(
  store: LocalProgressStore,
  seriesId: string,
  progress: LocalSeriesProgress,
): LocalProgressStore {
  const next = { ...store, [seriesId]: progress };
  const entries = Object.entries(next).sort((a, b) => b[1].updatedAt.localeCompare(a[1].updatedAt));
  return Object.fromEntries(entries.slice(0, MAX_SERIES));
}

export function readLocalProgress(): LocalProgressStore {
  try {
    return parseLocalProgress(window.localStorage.getItem(LOCAL_PROGRESS_KEY));
  } catch {
    return {};
  }
}

export function writeLocalProgress(seriesId: string, progress: LocalSeriesProgress): void {
  try {
    const next = upsertLocalProgress(readLocalProgress(), seriesId, progress);
    window.localStorage.setItem(LOCAL_PROGRESS_KEY, JSON.stringify(next));
  } catch {
    // Storage unavailable: progress is simply not kept for this guest.
  }
}
