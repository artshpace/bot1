import { Skeleton } from "@/components/ui/skeleton";

export function SeriesCardSkeleton() {
  return (
    <div>
      <Skeleton className="aspect-[3/4] rounded-card" />
      <Skeleton className="mt-2 h-4 w-3/4" />
      <Skeleton className="mt-1.5 h-3 w-1/2" />
    </div>
  );
}

export function SeriesRailSkeleton() {
  return (
    <div className="py-3" aria-hidden>
      <Skeleton className="mx-4 h-5 w-40" />
      <div className="mt-3 flex gap-3 overflow-hidden px-4">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="w-[36vw] max-w-[180px] shrink-0">
            <SeriesCardSkeleton />
          </div>
        ))}
      </div>
    </div>
  );
}

export function SeriesGridSkeleton({ count = 12 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6" aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <SeriesCardSkeleton key={i} />
      ))}
    </div>
  );
}
