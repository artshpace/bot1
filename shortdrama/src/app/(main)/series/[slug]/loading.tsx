import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-6 md:flex md:gap-8 md:pt-10" role="status" aria-label="Загрузка сериала">
      <Skeleton className="mx-auto aspect-[3/4] w-[60vw] max-w-72 rounded-card md:mx-0 md:w-72" />
      <div className="mt-6 flex-1 space-y-3 md:mt-0">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-8 w-3/4" />
        <Skeleton className="h-6 w-56" />
        <Skeleton className="h-12 w-full max-w-md rounded-full" />
        <Skeleton className="h-16 w-full max-w-2xl" />
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-20 w-full max-w-2xl" />
        ))}
      </div>
    </div>
  );
}
