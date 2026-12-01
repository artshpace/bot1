import Link from "next/link";
import { formatEpisodesCount } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { SeriesCard as SeriesCardData } from "@/lib/data/types";
import { Poster } from "./poster";
import { SeriesBadge } from "./series-badge";

type Props = {
  series: SeriesCardData;
  sizes: string;
  priority?: boolean;
  className?: string;
};

export function SeriesCard({ series, sizes, priority, className }: Props) {
  const genre = series.genres[0]?.name;
  return (
    <Link
      href={`/series/${series.slug}`}
      className={cn("group block rounded-card outline-none focus-visible:ring-2 focus-visible:ring-accent", className)}
    >
      <div className="relative transition-transform duration-300 group-hover:scale-[1.02] group-active:scale-[0.98]">
        <Poster src={series.posterUrl} title={series.title} sizes={sizes} priority={priority} />
        <SeriesBadge series={series} className="absolute left-2 top-2" />
        <span className="absolute bottom-2 right-2 rounded-md bg-black/65 px-1.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-sm">
          {formatEpisodesCount(series.episodesCount)}
        </span>
      </div>
      <h3 className="mt-2 line-clamp-2 text-sm font-semibold leading-snug">{series.title}</h3>
      {genre && <p className="text-xs text-accent-text">{genre}</p>}
      {series.description && <p className="mt-0.5 line-clamp-2 text-xs leading-snug text-muted">{series.description}</p>}
    </Link>
  );
}
