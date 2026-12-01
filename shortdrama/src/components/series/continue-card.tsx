import Link from "next/link";
import { Play } from "lucide-react";
import type { ContinueWatchingItem } from "@/lib/data/types";
import { Poster } from "./poster";

export function ContinueCard({ item, sizes }: { item: ContinueWatchingItem; sizes: string }) {
  return (
    <Link
      href={`/watch/${item.episodeId}`}
      className="group block rounded-card outline-none focus-visible:ring-2 focus-visible:ring-accent"
    >
      <div className="relative">
        <Poster src={item.series.posterUrl} title={item.series.title} sizes={sizes} />
        <span className="absolute inset-0 flex items-center justify-center">
          <span className="flex size-11 items-center justify-center rounded-full bg-black/55 backdrop-blur-sm transition-transform group-hover:scale-110">
            <Play className="size-5 fill-white text-white" aria-hidden />
          </span>
        </span>
        <div className="absolute inset-x-2 bottom-2 h-1 overflow-hidden rounded-full bg-white/25">
          <div className="h-full bg-accent" style={{ width: `${Math.min(100, Math.max(0, item.completionPercent))}%` }} />
        </div>
      </div>
      <h3 className="mt-2 line-clamp-1 text-sm font-semibold">{item.series.title}</h3>
      <p className="text-xs text-muted">Серия {item.episodeNumber}</p>
    </Link>
  );
}
