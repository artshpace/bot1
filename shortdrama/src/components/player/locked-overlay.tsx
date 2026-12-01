"use client";

import Link from "next/link";
import { useState } from "react";
import { Coins, Crown, Lock, LogIn, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { loginUrl } from "@/lib/routes";
import type { PlaybackSource, PlayerEpisode } from "@/lib/player/types";

type Props = {
  episode: PlayerEpisode;
  status: Exclude<PlaybackSource["status"], "ok">;
  seriesHref: string;
  posterUrl: string | null;
  onRetry: () => void;
};

/** Shown instead of the video when the episode cannot be played. */
export function LockedOverlay({ episode, status, seriesHref, posterUrl, onRetry }: Props) {
  const [unlockOpen, setUnlockOpen] = useState(false);

  const content = (() => {
    switch (status) {
      case "login_required":
        return {
          icon: <LogIn className="size-7" aria-hidden />,
          title: `Серия ${episode.number} доступна после входа`,
          text: "Войдите или зарегистрируйтесь, чтобы продолжить просмотр.",
          action: (
            <Button asChild size="lg">
              <Link href={loginUrl(`/watch/${episode.id}`)}>Войти</Link>
            </Button>
          ),
        };
      case "locked":
        return {
          icon: <Lock className="size-7" aria-hidden />,
          title: `Серия ${episode.number} закрыта`,
          text: "Откройте серию, чтобы узнать, что будет дальше.",
          action: (
            <Button size="lg" onClick={() => setUnlockOpen(true)}>
              Открыть серию
            </Button>
          ),
        };
      case "error":
        return {
          icon: <RotateCcw className="size-7" aria-hidden />,
          title: "Не удалось загрузить видео",
          text: "Проверьте подключение к интернету и попробуйте ещё раз.",
          action: (
            <Button size="lg" onClick={onRetry}>
              Повторить
            </Button>
          ),
        };
      default:
        return {
          icon: <Lock className="size-7" aria-hidden />,
          title: "Серия недоступна",
          text: "Видео для этой серии пока не загружено.",
          action: null,
        };
    }
  })();

  return (
    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black px-8 text-center">
      {posterUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- decorative blurred backdrop, no optimisation needed
        <img src={posterUrl} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover opacity-35 blur-2xl" />
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-black/60 to-black/90" aria-hidden />
      <div className="relative flex flex-col items-center">
      <span className="flex size-16 items-center justify-center rounded-full bg-white/10">{content.icon}</span>
      <h2 className="mt-5 text-xl font-bold">{content.title}</h2>
      <p className="mt-2 max-w-xs text-sm text-white/70">{content.text}</p>
      <div className="mt-6 flex flex-col items-center gap-3">
        {content.action}
        <Button asChild variant="ghost">
          <Link href={seriesHref}>К списку серий</Link>
        </Button>
      </div>
      </div>
      {unlockOpen && <UnlockSheet episode={episode} onClose={() => setUnlockOpen(false)} />}
    </div>
  );
}

/** Demonstration of future unlock options. No payment is performed. */
function UnlockSheet({ episode, onClose }: { episode: PlayerEpisode; onClose: () => void }) {
  const [notice, setNotice] = useState(false);
  const options = [
    episode.accessType !== "coins" && { key: "sub", icon: <Crown className="size-5 text-amber-400" />, label: "Подписка", hint: "Все серии без ограничений" },
    { key: "coins", icon: <Coins className="size-5 text-amber-400" />, label: episode.price > 0 ? `За ${episode.price} монет` : "За монеты", hint: "Откройте только эту серию" },
  ].filter(Boolean) as { key: string; icon: React.ReactNode; label: string; hint: string }[];

  return (
    <div className="absolute inset-0 z-30 flex items-end bg-black/60" role="dialog" aria-modal="true" aria-labelledby="unlock-title">
      <button type="button" aria-label="Закрыть" className="absolute inset-0 cursor-default" onClick={onClose} />
      <div className="relative w-full rounded-t-3xl bg-surface p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-left">
        <div className="flex items-center justify-between">
          <h3 id="unlock-title" className="text-lg font-bold">
            Открыть серию {episode.number}
          </h3>
          <Button variant="ghost" size="icon" aria-label="Закрыть" onClick={onClose}>
            <X className="size-5" />
          </Button>
        </div>
        <ul className="mt-3 space-y-2">
          {options.map((o) => (
            <li key={o.key}>
              <button
                type="button"
                onClick={() => setNotice(true)}
                className="flex w-full items-center gap-3 rounded-2xl border border-border bg-surface-2 p-4 text-left transition-colors hover:border-accent/60"
              >
                {o.icon}
                <span className="flex-1">
                  <span className="block font-semibold">{o.label}</span>
                  <span className="block text-xs text-muted">{o.hint}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        <p role="status" className="mt-4 min-h-10 text-center text-sm text-muted">
          {notice ? "Это демонстрация: оплата будет подключена на следующем этапе развития продукта." : ""}
        </p>
      </div>
    </div>
  );
}
