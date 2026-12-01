import { SeriesRailSkeleton } from "@/components/series/skeletons";

export default function Loading() {
  return (
    <div className="pt-2" role="status" aria-label="Загрузка">
      <SeriesRailSkeleton />
      <SeriesRailSkeleton />
      <SeriesRailSkeleton />
    </div>
  );
}
