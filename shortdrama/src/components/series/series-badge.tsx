import { Flame, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { seriesBadge } from "@/lib/data/mappers";
import type { SeriesCard } from "@/lib/data/types";

export function SeriesBadge({ series, className }: { series: SeriesCard; className?: string }) {
  const badge = seriesBadge(series);
  if (badge === "new") {
    return (
      <Badge className={className}>
        <Sparkles aria-hidden /> Новинка
      </Badge>
    );
  }
  if (badge === "popular") {
    return (
      <Badge variant="secondary" className={className}>
        <Flame aria-hidden className="text-accent-text" /> Популярное
      </Badge>
    );
  }
  return null;
}
