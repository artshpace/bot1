import { Skeleton } from "@/components/ui/skeleton";
import { SeriesGridSkeleton } from "@/components/series/skeletons";

export default function Loading() {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-4" role="status" aria-label="Загрузка каталога">
      <Skeleton className="h-11 rounded-full" />
      <div className="mt-4 flex gap-2 overflow-hidden">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-9 w-24 shrink-0 rounded-full" />
        ))}
      </div>
      <Skeleton className="mt-4 h-10 w-52 rounded-full" />
      <div className="mt-5">
        <SeriesGridSkeleton />
      </div>
    </div>
  );
}
