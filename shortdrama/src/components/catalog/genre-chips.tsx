import Link from "next/link";
import { cn } from "@/lib/utils";
import type { GenreRef } from "@/lib/data/types";

type Props = {
  genres: GenreRef[];
  /** undefined = nothing highlighted */
  activeSlug?: string | null;
  hrefFor: (slug: string | null) => string;
  allLabel?: string;
};

export function GenreChips({ genres, activeSlug, hrefFor, allLabel = "Все" }: Props) {
  const chip = (slug: string | null, label: string) => {
    const active = activeSlug === slug;
    return (
      <li key={slug ?? "all"} className="shrink-0">
        <Link
          href={hrefFor(slug)}
          scroll={false}
          aria-current={active ? "true" : undefined}
          className={cn(
            "inline-flex h-9 items-center rounded-full border px-4 text-sm font-medium transition-colors",
            active
              ? "border-accent bg-accent text-accent-foreground"
              : "border-border bg-surface text-muted hover:text-foreground",
          )}
        >
          {label}
        </Link>
      </li>
    );
  };

  return (
    <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {chip(null, allLabel)}
      {genres.map((g) => chip(g.slug, g.name))}
    </ul>
  );
}
