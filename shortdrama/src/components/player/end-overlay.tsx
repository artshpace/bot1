"use client";

import Link from "next/link";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PlayerEpisode } from "@/lib/player/types";

type CountdownProps = {
  next: PlayerEpisode;
  secondsLeft: number | null;
  onPlayNow: () => void;
  onCancel: () => void;
  onReplay: () => void;
};

/** "Next episode in 3…" with cancel; after cancelling, offers manual choices. */
export function NextEpisodeOverlay({ next, secondsLeft, onPlayNow, onCancel, onReplay }: CountdownProps) {
  const counting = secondsLeft !== null;
  return (
    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/70 px-8 text-center backdrop-blur-sm">
      <p className="text-sm text-white/70">Следующая серия</p>
      <h2 className="mt-1 text-2xl font-bold">
        Серия {next.number}
        {next.title ? `: ${next.title}` : ""}
      </h2>
      {counting && (
        <div className="relative mt-6 flex size-20 items-center justify-center" aria-live="assertive">
          <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90" aria-hidden>
            <circle cx="18" cy="18" r="16" fill="none" stroke="rgb(255 255 255 / 0.15)" strokeWidth="3" />
            <circle
              key={secondsLeft}
              cx="18"
              cy="18"
              r="16"
              fill="none"
              stroke="var(--accent)"
              strokeWidth="3"
              strokeDasharray="100.5"
              strokeDashoffset="0"
              className="animate-[countdown_1s_linear_forwards]"
            />
          </svg>
          <span className="text-3xl font-extrabold" data-testid="countdown">
            {secondsLeft}
          </span>
        </div>
      )}
      <div className="mt-6 flex flex-col items-center gap-3">
        <Button size="lg" onClick={onPlayNow}>
          Смотреть сейчас
        </Button>
        {counting ? (
          <Button variant="ghost" onClick={onCancel}>
            Отмена
          </Button>
        ) : (
          <Button variant="ghost" onClick={onReplay}>
            <RotateCcw className="size-4" aria-hidden /> Пересмотреть серию
          </Button>
        )}
      </div>
    </div>
  );
}

export function SeriesFinishedOverlay({ seriesHref, ongoing, onReplay }: { seriesHref: string; ongoing: boolean; onReplay: () => void }) {
  return (
    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/75 px-8 text-center backdrop-blur-sm">
      <h2 className="text-2xl font-bold">Вы посмотрели все серии</h2>
      <p className="mt-2 text-sm text-white/70">
        {ongoing ? "Новые серии скоро появятся — загляните позже." : "Найдите следующую историю в каталоге."}
      </p>
      <div className="mt-6 flex flex-col items-center gap-3">
        <Button asChild size="lg">
          <Link href="/catalog">Смотреть другие сериалы</Link>
        </Button>
        <Button asChild variant="secondary">
          <Link href={seriesHref}>К сериалу</Link>
        </Button>
        <Button variant="ghost" onClick={onReplay}>
          <RotateCcw className="size-4" aria-hidden /> Пересмотреть серию
        </Button>
      </div>
    </div>
  );
}
