"use client";

import { useMemo, useSyncExternalStore } from "react";
import { LOCAL_PROGRESS_KEY, parseLocalProgress, type LocalProgressStore } from "@/lib/progress/local";

export const LOCAL_PROGRESS_EVENT = "sd:local-progress";

function subscribe(onChange: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === LOCAL_PROGRESS_KEY) onChange();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(LOCAL_PROGRESS_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(LOCAL_PROGRESS_EVENT, onChange);
  };
}

function getSnapshot(): string | null {
  try {
    return window.localStorage.getItem(LOCAL_PROGRESS_KEY);
  } catch {
    return null;
  }
}

/** Guest progress from localStorage; empty during SSR and first hydration. */
export function useLocalProgress(): LocalProgressStore {
  const raw = useSyncExternalStore(subscribe, getSnapshot, () => null);
  return useMemo(() => parseLocalProgress(raw), [raw]);
}
