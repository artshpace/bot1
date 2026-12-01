"use client";

import Link from "next/link";
import { Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLocalProgress } from "@/hooks/use-local-progress";
import { resolveResumeTarget } from "@/lib/data/mappers";
import type { ResumeTarget } from "@/lib/data/types";

type Props = {
  seriesId: string;
  episodes: { id: string; number: number }[];
  /** Resolved on the server for signed-in users. */
  serverResume: ResumeTarget | null;
  isAuthenticated: boolean;
};

/** "Watch" / "Continue from episode N"; guests resume from browser storage. */
export function WatchButton({ seriesId, episodes, serverResume, isAuthenticated }: Props) {
  const local = useLocalProgress()[seriesId];
  const target =
    !isAuthenticated && local
      ? resolveResumeTarget(episodes, {
          episodeId: local.episodeId,
          positionSeconds: local.positionSeconds,
          isCompleted: false,
          completionPercent: local.completionPercent,
        })
      : serverResume;

  if (!target) {
    return (
      <Button size="lg" disabled className="flex-1">
        Серии скоро появятся
      </Button>
    );
  }

  return (
    <Button asChild size="lg" className="flex-1">
      <Link href={`/watch/${target.episodeId}`}>
        <Play className="size-5 fill-current" aria-hidden />
        {target.isContinue ? `Продолжить · серия ${target.episodeNumber}` : "Смотреть"}
      </Link>
    </Button>
  );
}
