"use client";

import { Maximize, Minimize, Pause, Play, SkipBack, SkipForward, Volume2, VolumeX } from "lucide-react";
import { formatClock } from "@/lib/player/logic";
import { cn } from "@/lib/utils";

type Props = {
  visible: boolean;
  paused: boolean;
  muted: boolean;
  volume: number;
  currentTime: number;
  duration: number;
  bufferedEnd: number;
  isFullscreen: boolean;
  hasPrev: boolean;
  hasNext: boolean;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  onToggleMute: () => void;
  onVolume: (volume: number) => void;
  onPrev: () => void;
  onNext: () => void;
  onToggleFullscreen: () => void;
  onInteract: () => void;
};

const iconButton =
  "flex size-11 items-center justify-center rounded-full text-white transition-colors hover:bg-white/10 disabled:opacity-35 disabled:hover:bg-transparent";

export function PlayerControls(props: Props) {
  const { visible, paused, muted, volume, currentTime, duration, bufferedEnd, isFullscreen } = props;
  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;
  const buffered = duration > 0 ? (bufferedEnd / duration) * 100 : 0;

  return (
    <div
      className={cn(
        "absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/85 via-black/40 to-transparent px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-16 transition-opacity duration-300",
        visible ? "opacity-100" : "pointer-events-none opacity-0",
      )}
      onPointerDown={props.onInteract}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="relative px-1">
        <div className="pointer-events-none absolute inset-x-1 top-1/2 h-1 -translate-y-1/2 rounded-full">
          <div className="h-full rounded-full bg-white/25" style={{ width: `${buffered}%` }} />
        </div>
        <input
          type="range"
          className="seek-bar relative w-full"
          min={0}
          max={duration || 0}
          step={0.1}
          value={Math.min(currentTime, duration || 0)}
          style={{ "--progress": `${progress}%` } as React.CSSProperties}
          aria-label="Перемотка"
          aria-valuetext={`${formatClock(currentTime)} из ${formatClock(duration)}`}
          onChange={(e) => props.onSeek(Number(e.target.value))}
        />
      </div>
      <div className="mt-1 flex items-center justify-between px-1 text-xs tabular-nums text-white/80">
        <span>{formatClock(currentTime)}</span>
        <span>{formatClock(duration)}</span>
      </div>

      <div className="mt-1 flex items-center gap-1">
        <button type="button" className={iconButton} onClick={props.onPrev} disabled={!props.hasPrev} aria-label="Предыдущая серия">
          <SkipBack className="size-5 fill-current" />
        </button>
        <button type="button" className={iconButton} onClick={props.onTogglePlay} aria-label={paused ? "Воспроизвести" : "Пауза"}>
          {paused ? <Play className="size-6 fill-current" /> : <Pause className="size-6 fill-current" />}
        </button>
        <button type="button" className={iconButton} onClick={props.onNext} disabled={!props.hasNext} aria-label="Следующая серия">
          <SkipForward className="size-5 fill-current" />
        </button>

        <div className="flex-1" />

        <button type="button" className={iconButton} onClick={props.onToggleMute} aria-label={muted ? "Включить звук" : "Выключить звук"}>
          {muted || volume === 0 ? <VolumeX className="size-5" /> : <Volume2 className="size-5" />}
        </button>
        {/* Mobile browsers ignore programmatic volume; the slider is for pointer devices. */}
        <input
          type="range"
          className="seek-bar mr-2 hidden w-20 [@media(pointer:fine)]:block"
          min={0}
          max={1}
          step={0.05}
          value={muted ? 0 : volume}
          style={{ "--progress": `${(muted ? 0 : volume) * 100}%` } as React.CSSProperties}
          aria-label="Громкость"
          onChange={(e) => props.onVolume(Number(e.target.value))}
        />
        <button
          type="button"
          className={iconButton}
          onClick={props.onToggleFullscreen}
          aria-label={isFullscreen ? "Выйти из полноэкранного режима" : "Полноэкранный режим"}
        >
          {isFullscreen ? <Minimize className="size-5" /> : <Maximize className="size-5" />}
        </button>
      </div>
    </div>
  );
}
