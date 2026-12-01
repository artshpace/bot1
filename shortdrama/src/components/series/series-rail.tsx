import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { HomeSection } from "@/lib/data/types";
import { ContinueCard } from "./continue-card";
import { SeriesCard } from "./series-card";

const RAIL_CARD_SIZES = "(min-width: 768px) 180px, 36vw";

/** Horizontal, swipeable list of series for the home page. */
export function SeriesRail({ section, priority = false }: { section: HomeSection; priority?: boolean }) {
  return (
    <section aria-labelledby={`rail-${section.id}`} className="py-3">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4">
        <h2 id={`rail-${section.id}`} className="text-lg font-bold">
          {section.title}
        </h2>
        {section.href && (
          <Link href={section.href} className="flex items-center text-sm text-muted hover:text-foreground">
            Все <ChevronRight className="size-4" aria-hidden />
          </Link>
        )}
      </div>
      <ul className="mx-auto mt-3 flex max-w-6xl snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {section.kind === "continue"
          ? section.items.map((item) => (
              <li key={item.series.id} className="w-[36vw] max-w-[180px] shrink-0 snap-start">
                <ContinueCard item={item} sizes={RAIL_CARD_SIZES} />
              </li>
            ))
          : section.items.map((series, index) => (
              <li key={series.id} className="w-[36vw] max-w-[180px] shrink-0 snap-start">
                <SeriesCard series={series} sizes={RAIL_CARD_SIZES} priority={priority && index < 3} />
              </li>
            ))}
      </ul>
    </section>
  );
}
