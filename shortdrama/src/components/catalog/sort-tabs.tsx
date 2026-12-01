import Link from "next/link";
import { cn } from "@/lib/utils";
import type { CatalogSort } from "@/lib/data/types";

const LABELS: Record<CatalogSort, string> = { popular: "Популярные", new: "Новые" };

export function SortTabs({ active, hrefFor }: { active: CatalogSort; hrefFor: (sort: CatalogSort) => string }) {
  return (
    <div role="tablist" aria-label="Сортировка" className="inline-flex rounded-full bg-surface p-1">
      {(Object.keys(LABELS) as CatalogSort[]).map((sort) => (
        <Link
          key={sort}
          role="tab"
          aria-selected={sort === active}
          href={hrefFor(sort)}
          scroll={false}
          className={cn(
            "rounded-full px-4 py-1.5 text-sm font-medium transition-colors",
            sort === active ? "bg-surface-2 text-foreground" : "text-muted hover:text-foreground",
          )}
        >
          {LABELS[sort]}
        </Link>
      ))}
    </div>
  );
}
