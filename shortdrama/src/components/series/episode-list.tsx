import Image from "next/image";
import Link from "next/link";
import { Lock, Play } from "lucide-react";
import { formatDuration } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { EpisodeListItem } from "@/lib/data/types";
import { episodeAccessLabel } from "./episode-access";

export function EpisodeList({ episodes, currentId }: { episodes: EpisodeListItem[]; currentId: string | null }) {
  return (
    <ol className="divide-y divide-border/60">
      {episodes.map((episode) => {
        const access = episodeAccessLabel(episode);
        const isCurrent = episode.id === currentId;
        return (
          <li key={episode.id}>
            <Link
              href={`/watch/${episode.id}`}
              aria-label={`Серия ${episode.number}${episode.title ? `: ${episode.title}` : ""}. ${access.label}`}
              className={cn(
                "flex items-center gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-surface",
                isCurrent && "bg-surface",
              )}
            >
              <div className="relative aspect-[9/16] w-12 shrink-0 overflow-hidden rounded-md bg-surface-2">
                {episode.thumbnailUrl ? (
                  <Image src={episode.thumbnailUrl} alt="" fill sizes="48px" className="object-cover" loading="lazy" />
                ) : (
                  <span className="absolute inset-0 flex items-center justify-center text-sm font-bold text-muted">
                    {episode.number}
                  </span>
                )}
                {access.locked && (
                  <span className="absolute inset-0 flex items-center justify-center bg-black/55">
                    <Lock className="size-4 text-white" aria-hidden />
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">
                  Серия {episode.number}
                  {isCurrent && <span className="ml-2 text-xs font-medium text-accent">смотрите сейчас</span>}
                </p>
                {episode.title && <p className="line-clamp-1 text-sm text-muted">{episode.title}</p>}
                <p className="mt-0.5 text-xs text-muted">
                  {formatDuration(episode.durationSeconds)} ·{" "}
                  <span className={access.locked ? "text-muted" : "text-emerald-400"}>{access.label}</span>
                </p>
              </div>
              {access.locked ? (
                <Lock className="size-4 shrink-0 text-muted" aria-hidden />
              ) : (
                <Play className="size-4 shrink-0 fill-foreground text-foreground" aria-hidden />
              )}
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
