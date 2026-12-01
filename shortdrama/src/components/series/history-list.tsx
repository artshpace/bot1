import Link from "next/link";
import { CheckCircle2, Play } from "lucide-react";
import type { HistoryItem } from "@/lib/data/user";
import { Poster } from "./poster";

const dateFormatter = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short" });

export function HistoryList({ items }: { items: HistoryItem[] }) {
  return (
    <ul className="divide-y divide-border/60">
      {items.map((item) => (
        <li key={item.series.id} className="flex items-center gap-3 py-3">
          <Link href={`/series/${item.series.slug}`} className="w-16 shrink-0">
            <Poster src={item.series.posterUrl} title={item.series.title} sizes="64px" className="rounded-lg" />
          </Link>
          <div className="min-w-0 flex-1">
            <Link href={`/series/${item.series.slug}`} className="line-clamp-1 font-semibold hover:underline">
              {item.series.title}
            </Link>
            <p className="mt-0.5 flex items-center gap-1 text-xs text-muted">
              {item.isCompleted && <CheckCircle2 className="size-3.5 text-emerald-400" aria-hidden />}
              Серия {item.episodeNumber} · {item.isCompleted ? "досмотрена" : `${item.completionPercent}%`} ·{" "}
              {dateFormatter.format(new Date(item.updatedAt))}
            </p>
            <div className="mt-2 h-1 overflow-hidden rounded-full bg-surface-2">
              <div className="h-full bg-accent" style={{ width: `${item.completionPercent}%` }} />
            </div>
          </div>
          <Link
            href={`/series/${item.series.slug}`}
            aria-label={`Продолжить «${item.series.title}»`}
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-2 hover:bg-border"
          >
            <Play className="size-4 fill-current" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
}
