"use client";

import { useEffect, useMemo, useState } from "react";
import { useLocalProgress } from "@/hooks/use-local-progress";
import { createClient } from "@/lib/supabase/client";
import { SERIES_CARD_SELECT, orderByIds, toSeriesCard } from "@/lib/data/mappers";
import type { ContinueWatchingItem, SeriesCard } from "@/lib/data/types";
import { SeriesRail } from "./series-rail";

const LIMIT = 12;

/** "Continue watching" for guests, based on progress saved in this browser. */
export function GuestContinueRail() {
  const progress = useLocalProgress();
  const ids = useMemo(
    () =>
      Object.entries(progress)
        .sort((a, b) => b[1].updatedAt.localeCompare(a[1].updatedAt))
        .slice(0, LIMIT)
        .map(([seriesId]) => seriesId),
    [progress],
  );
  const idsKey = ids.join(",");
  const [cards, setCards] = useState<SeriesCard[]>([]);

  useEffect(() => {
    if (!idsKey) return;
    let cancelled = false;
    const list = idsKey.split(",");
    createClient()
      .from("series")
      .select(SERIES_CARD_SELECT)
      .in("id", list)
      .then(({ data }) => {
        // Network errors simply hide the rail: it is a convenience, not core content.
        if (!cancelled && data) setCards(orderByIds(data.map(toSeriesCard), list));
      });
    return () => {
      cancelled = true;
    };
  }, [idsKey]);

  const items: ContinueWatchingItem[] = idsKey
    ? cards.flatMap((series) => {
        const p = progress[series.id];
        return p
          ? [{ series, episodeId: p.episodeId, episodeNumber: p.episodeNumber, completionPercent: p.completionPercent }]
          : [];
      })
    : [];

  if (items.length === 0) {
    return null;
  }
  return <SeriesRail section={{ id: "guest-continue", title: "Продолжить просмотр", kind: "continue", href: null, items }} />;
}
