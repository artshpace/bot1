"use client";

import { Lock, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { PlayerEpisode } from "@/lib/player/types";

type Props = {
  seriesTitle: string;
  episodes: PlayerEpisode[];
  currentId: string;
  onSelect: (episodeId: string) => void;
  onClose: () => void;
};

export function EpisodesSheet({ seriesTitle, episodes, currentId, onSelect, onClose }: Props) {
  return (
    <div className="absolute inset-0 z-30 flex items-end bg-black/60" role="dialog" aria-modal="true" aria-labelledby="episodes-title">
      <button type="button" aria-label="Закрыть" className="absolute inset-0 cursor-default" onClick={onClose} />
      <div className="relative max-h-[70%] w-full overflow-y-auto rounded-t-3xl bg-surface p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between">
          <div>
            <h3 id="episodes-title" className="text-lg font-bold">
              Серии
            </h3>
            <p className="text-xs text-muted">{seriesTitle}</p>
          </div>
          <Button variant="ghost" size="icon" aria-label="Закрыть" onClick={onClose}>
            <X className="size-5" />
          </Button>
        </div>
        <ol className="mt-4 grid grid-cols-5 gap-2">
          {episodes.map((e) => {
            const current = e.id === currentId;
            const locked = e.access !== "ok";
            return (
              <li key={e.id}>
                <button
                  type="button"
                  onClick={() => onSelect(e.id)}
                  aria-current={current ? "true" : undefined}
                  aria-label={`Серия ${e.number}${locked ? ", закрыта" : ""}`}
                  className={cn(
                    "relative flex aspect-square w-full items-center justify-center rounded-xl text-sm font-semibold transition-colors",
                    current ? "bg-accent text-accent-foreground" : "bg-surface-2 hover:bg-border",
                    locked && !current && "text-muted",
                  )}
                >
                  {e.number}
                  {locked && <Lock className="absolute right-1 top-1 size-3" aria-hidden />}
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
