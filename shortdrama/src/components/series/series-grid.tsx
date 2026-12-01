import type { SeriesCard as SeriesCardData } from "@/lib/data/types";
import { SeriesCard } from "./series-card";

const GRID_SIZES = "(min-width: 1024px) 16vw, (min-width: 768px) 24vw, (min-width: 640px) 32vw, 48vw";

export function SeriesGrid({ items, priorityCount = 4 }: { items: SeriesCardData[]; priorityCount?: number }) {
  return (
    <ul className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
      {items.map((series, index) => (
        <li key={series.id}>
          <SeriesCard series={series} sizes={GRID_SIZES} priority={index < priorityCount} />
        </li>
      ))}
    </ul>
  );
}
