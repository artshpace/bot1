"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ListVideo, Loader2, Play, VolumeX } from "lucide-react";
import { useVideoSource } from "@/hooks/use-video-source";
import { readLocalProgress } from "@/lib/progress/local";
import {
  AUTOPLAY_DELAY_SECONDS,
  PROGRESS_SAVE_INTERVAL_MS,
  completionPercent,
  endAction,
  getNeighbors,
  isFinished,
  resolveStartPosition,
  swipeDirection,
} from "@/lib/player/logic";
import { completeView, fetchEpisodeSource, primeEpisodeSource, recordView, saveProgress } from "@/lib/player/client";
import type { PlaybackSource, PlayerEpisode, PlayerSeries, SavedPosition } from "@/lib/player/types";
import { EpisodesSheet } from "./episodes-sheet";
import { NextEpisodeOverlay, SeriesFinishedOverlay } from "./end-overlay";
import { LockedOverlay } from "./locked-overlay";
import { PlayerControls } from "./player-controls";

type Props = {
  series: PlayerSeries & { ongoing: boolean };
  episodes: PlayerEpisode[];
  initialEpisodeId: string;
  initialSource: PlaybackSource;
  /** Saved position of the initial episode for signed-in users. */
  saved: SavedPosition | null;
  userId: string | null;
};

type EndState = { type: "countdown"; next: PlayerEpisode; startedAt: number | null } | { type: "finished" } | null;

const CONTROLS_HIDE_MS = 3000;

type WebkitVideo = HTMLVideoElement & { webkitEnterFullscreen?: () => void };

export function WatchPlayer({ series, episodes, initialEpisodeId, initialSource, saved, userId }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [currentId, setCurrentId] = useState(initialEpisodeId);
  const [source, setSource] = useState<PlaybackSource | null>(initialSource);
  const [paused, setPaused] = useState(true);
  const [waiting, setWaiting] = useState(true);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bufferedEnd, setBufferedEnd] = useState(0);
  const [ended, setEnded] = useState<EndState>(null);
  const [now, setNow] = useState(0);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [episodesOpen, setEpisodesOpen] = useState(false);
  const [soundHint, setSoundHint] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const episode = episodes.find((e) => e.id === currentId) ?? episodes[0];
  const { prev, next, index } = getNeighbors(episodes, currentId);
  const seriesHref = `/series/${series.slug}`;

  // Mutable playback bookkeeping that must not trigger renders.
  const episodeRef = useRef(episode);
  const sourceRef = useRef(source);
  const autoplayRef = useRef(true);
  const initialEpisodePendingRef = useRef(true);
  const viewRef = useRef<{ episodeId: string; viewId: string | null } | null>(null);
  const lastSaveRef = useRef(0);
  const prefetchedRef = useRef<string | null>(null);
  const retriedRef = useRef<string | null>(null);
  const requestRef = useRef(0);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchRef = useRef<{ x: number; y: number } | null>(null);
  const swipedRef = useRef(false);

  useEffect(() => {
    episodeRef.current = episode;
    sourceRef.current = source;
  }, [episode, source]);

  useEffect(() => {
    primeEpisodeSource(initialEpisodeId, initialSource);
  }, [initialEpisodeId, initialSource]);

  // ---------------------------------------------------------------- progress
  const persist = useCallback(
    (completed = false) => {
      const video = videoRef.current;
      const ep = episodeRef.current;
      if (!video || !ep || sourceRef.current?.status !== "ok") return;
      const total = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : ep.durationSeconds;
      const position = completed ? total : video.currentTime;
      if (!completed && position < 1) return;
      lastSaveRef.current = Date.now();
      void saveProgress({
        userId,
        seriesId: series.id,
        episodeId: ep.id,
        episodeNumber: ep.number,
        positionSeconds: position,
        completionPercent: completionPercent(position, total),
        completed: completed || isFinished(position, total),
      });
    },
    [series.id, userId],
  );

  useEffect(() => {
    const onHidden = () => {
      if (document.visibilityState === "hidden") persist();
    };
    const onPageHide = () => persist();
    document.addEventListener("visibilitychange", onHidden);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onHidden);
      window.removeEventListener("pagehide", onPageHide);
      persist();
    };
  }, [persist]);

  // -------------------------------------------------------------- navigation
  const goTo = useCallback(
    async (episodeId: string, { autoplay = true } = {}) => {
      persist();
      videoRef.current?.pause();
      const target = episodes.find((e) => e.id === episodeId);
      setEnded(null);
      setEpisodesOpen(false);
      setCurrentId(episodeId);
      setSource(null);
      setCurrentTime(0);
      setDuration(target?.durationSeconds ?? 0);
      setBufferedEnd(0);
      setWaiting(true);
      autoplayRef.current = autoplay;
      initialEpisodePendingRef.current = false;
      window.history.replaceState(null, "", `/watch/${episodeId}`);

      const requestId = ++requestRef.current;
      const nextSource = await fetchEpisodeSource(episodeId);
      if (requestId === requestRef.current) {
        setSource(nextSource);
      }
    },
    [episodes, persist],
  );

  const retry = useCallback(async () => {
    const requestId = ++requestRef.current;
    setSource(null);
    const fresh = await fetchEpisodeSource(currentId, { fresh: true });
    if (requestId === requestRef.current) setSource(fresh);
  }, [currentId]);

  const handleMediaError = useCallback(() => {
    // A signed URL may have expired: refetch once, then give up.
    if (retriedRef.current !== currentId) {
      retriedRef.current = currentId;
      void retry();
    } else {
      setSource({ status: "error" });
    }
  }, [currentId, retry]);

  useVideoSource(videoRef, source, handleMediaError);

  // ---------------------------------------------------------------- playback
  const tryPlay = useCallback(async () => {
    const video = videoRef.current;
    if (!video) return;
    try {
      await video.play();
    } catch (error) {
      if (error instanceof DOMException && error.name === "NotAllowedError") {
        // Autoplay with sound is blocked without a user gesture: retry muted.
        video.muted = true;
        try {
          await video.play();
          setSoundHint(true);
        } catch {
          setPaused(true);
        }
      }
    }
  }, []);

  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video || sourceRef.current?.status !== "ok") return;
    if (video.paused) void tryPlay();
    else video.pause();
  }, [tryPlay]);

  const showControls = useCallback(() => {
    setControlsVisible(true);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    hideTimerRef.current = setTimeout(() => setControlsVisible(false), CONTROLS_HIDE_MS);
  }, []);

  useEffect(() => () => {
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
  }, []);

  const onLoadedMetadata = () => {
    const video = videoRef.current;
    const ep = episodeRef.current;
    if (!video || !ep) return;
    setDuration(video.duration);
    if (initialEpisodePendingRef.current) {
      initialEpisodePendingRef.current = false;
      const local = readLocalProgress()[series.id];
      const savedPosition =
        saved ??
        (!userId && local
          ? { episodeId: local.episodeId, positionSeconds: local.positionSeconds, completionPercent: local.completionPercent }
          : null);
      const start = resolveStartPosition(savedPosition, ep.id, video.duration);
      if (start > 0) video.currentTime = start;
    }
    if (autoplayRef.current) void tryPlay();
  };

  const onPlaying = () => {
    setWaiting(false);
    const ep = episodeRef.current;
    if (ep && viewRef.current?.episodeId !== ep.id) {
      const entry: { episodeId: string; viewId: string | null } = { episodeId: ep.id, viewId: null };
      viewRef.current = entry;
      void recordView(ep.id).then((id) => {
        entry.viewId = id;
      });
    }
  };

  const onTimeUpdate = () => {
    const video = videoRef.current;
    if (!video) return;
    setCurrentTime(video.currentTime);
    if (!video.paused && Date.now() - lastSaveRef.current > PROGRESS_SAVE_INTERVAL_MS) {
      persist();
    }
    // Warm up the next episode's source (JSON only, no video bytes) halfway through.
    if (next && next.access === "ok" && prefetchedRef.current !== next.id && video.currentTime > video.duration / 2) {
      prefetchedRef.current = next.id;
      void fetchEpisodeSource(next.id);
    }
  };

  const onProgress = () => {
    const video = videoRef.current;
    if (video && video.buffered.length > 0) {
      setBufferedEnd(video.buffered.end(video.buffered.length - 1));
    }
  };

  const onEnded = () => {
    persist(true);
    const viewId = viewRef.current?.episodeId === currentId ? viewRef.current.viewId : null;
    if (viewId) void completeView(viewId);

    const action = endAction(episodes, currentId);
    if (action.type === "countdown") {
      const startedAt = Date.now();
      setNow(startedAt);
      setEnded({ type: "countdown", next: action.next, startedAt });
    } else if (action.type === "locked") {
      void goTo(action.next.id, { autoplay: false });
    } else {
      setEnded({ type: "finished" });
    }
  };

  // Countdown to the next episode.
  const countdownNextId = ended?.type === "countdown" && ended.startedAt !== null ? ended.next.id : null;
  const countdownStartedAt = ended?.type === "countdown" ? ended.startedAt : null;
  useEffect(() => {
    if (!countdownNextId || countdownStartedAt === null) return;
    const timer = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (t - countdownStartedAt >= AUTOPLAY_DELAY_SECONDS * 1000) {
        clearInterval(timer);
        void goTo(countdownNextId);
      }
    }, 200);
    return () => clearInterval(timer);
  }, [countdownNextId, countdownStartedAt, goTo]);

  const secondsLeft =
    ended?.type === "countdown" && ended.startedAt !== null
      ? Math.max(1, Math.ceil(AUTOPLAY_DELAY_SECONDS - (now - ended.startedAt) / 1000))
      : null;

  const replay = () => {
    setEnded(null);
    const video = videoRef.current;
    if (video) {
      video.currentTime = 0;
      void tryPlay();
    }
  };

  // ----------------------------------------------------------------- volume
  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    if (!video.muted && video.volume === 0) video.volume = 1;
    setSoundHint(false);
  };

  const changeVolume = (value: number) => {
    const video = videoRef.current;
    if (!video) return;
    video.volume = value;
    video.muted = value === 0;
    setSoundHint(false);
  };

  // ------------------------------------------------------------- fullscreen
  const toggleFullscreen = useCallback(() => {
    const container = containerRef.current;
    const video = videoRef.current as WebkitVideo | null;
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else if (container?.requestFullscreen) {
      container.requestFullscreen().catch(() => video?.webkitEnterFullscreen?.());
    } else {
      // iPhone Safari supports fullscreen only for the video element itself.
      video?.webkitEnterFullscreen?.();
    }
  }, []);

  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  // --------------------------------------------------------------- keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey || e.altKey) return;
      const video = videoRef.current;
      switch (e.key) {
        case " ":
        case "k":
          e.preventDefault();
          togglePlay();
          break;
        case "ArrowRight":
          if (video) video.currentTime = Math.min(video.duration || 0, video.currentTime + 5);
          break;
        case "ArrowLeft":
          if (video) video.currentTime = Math.max(0, video.currentTime - 5);
          break;
        case "m":
          if (video) video.muted = !video.muted;
          break;
        case "f":
          toggleFullscreen();
          break;
        case "N":
          if (next) void goTo(next.id);
          break;
        case "P":
          if (prev) void goTo(prev.id);
          break;
        default:
          return;
      }
      showControls();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goTo, next, prev, showControls, toggleFullscreen, togglePlay]);

  // ------------------------------------------------------------------ touch
  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    touchRef.current = { x: t.clientX, y: t.clientY };
    swipedRef.current = false;
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    const start = touchRef.current;
    const t = e.changedTouches[0];
    touchRef.current = null;
    if (!start || !t) return;
    const direction = swipeDirection(t.clientX - start.x, t.clientY - start.y);
    if (!direction) return;
    swipedRef.current = true;
    if (direction === "next" && next) void goTo(next.id);
    if (direction === "prev" && prev) void goTo(prev.id);
  };

  const onSurfaceClick = () => {
    if (swipedRef.current) {
      swipedRef.current = false;
      return;
    }
    togglePlay();
    showControls();
  };

  // ----------------------------------------------------------------- render
  const blocked = source !== null && source.status !== "ok";
  const overlayOpen = blocked || ended !== null;
  const showBigPlay = !overlayOpen && source?.status === "ok" && paused && !waiting;
  const showSpinner = !overlayOpen && (source === null || (waiting && !paused));

  return (
    <div ref={containerRef} className="fixed inset-0 flex items-center justify-center bg-black text-white">
      <div className="relative h-full w-full max-w-[calc(100dvh*9/16)] overflow-hidden bg-black">
        <video
          ref={videoRef}
          className="absolute inset-0 h-full w-full object-contain"
          playsInline
          preload="metadata"
          poster={episode?.thumbnailUrl ?? undefined}
          data-testid="video"
          onLoadedMetadata={onLoadedMetadata}
          onPlay={() => setPaused(false)}
          onPause={() => {
            setPaused(true);
            persist();
          }}
          onPlaying={onPlaying}
          onWaiting={() => setWaiting(true)}
          onCanPlay={() => setWaiting(false)}
          onTimeUpdate={onTimeUpdate}
          onProgress={onProgress}
          onEnded={onEnded}
          onError={() => source?.status === "ok" && handleMediaError()}
          onVolumeChange={() => {
            const video = videoRef.current;
            if (!video) return;
            setMuted(video.muted);
            setVolume(video.volume);
          }}
        />

        {/* Tap/swipe surface */}
        <div
          className="absolute inset-0"
          onClick={onSurfaceClick}
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
          data-testid="tap-surface"
          aria-hidden
        />

        {showSpinner && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center" role="status" aria-label="Загрузка видео">
            <Loader2 className="size-10 animate-spin text-white/80" />
          </div>
        )}
        {showBigPlay && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="flex size-20 items-center justify-center rounded-full bg-black/45 backdrop-blur-sm">
              <Play className="size-9 translate-x-0.5 fill-white" aria-hidden />
            </span>
          </div>
        )}

        {/* Top bar */}
        <div
          className={`absolute inset-x-0 top-0 z-[25] flex items-center gap-2 bg-gradient-to-b from-black/80 to-transparent px-2 pb-10 pt-[calc(0.5rem+env(safe-area-inset-top))] transition-opacity duration-300 ${
            controlsVisible || paused || overlayOpen ? "opacity-100" : "pointer-events-none opacity-0"
          }`}
        >
          <Link href={seriesHref} aria-label="Назад к сериалу" className="flex size-11 items-center justify-center rounded-full hover:bg-white/10">
            <ChevronLeft className="size-6" />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{series.title}</p>
            <p className="text-xs text-white/70" data-testid="episode-label">
              Серия {episode?.number} из {episodes.length}
              {episode?.title ? ` · ${episode.title}` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setEpisodesOpen(true)}
            className="flex h-10 items-center gap-1.5 rounded-full bg-white/10 px-3 text-sm font-medium hover:bg-white/20"
          >
            <ListVideo className="size-4" aria-hidden /> Серии
          </button>
        </div>

        {soundHint && muted && !overlayOpen && (
          <button
            type="button"
            onClick={toggleMute}
            className="absolute left-1/2 top-[calc(4.5rem+env(safe-area-inset-top))] z-10 flex -translate-x-1/2 items-center gap-2 rounded-full bg-black/70 px-4 py-2 text-sm font-medium backdrop-blur-sm"
          >
            <VolumeX className="size-4" aria-hidden /> Включить звук
          </button>
        )}

        {!overlayOpen && (
          <PlayerControls
            visible={controlsVisible || paused}
            paused={paused}
            muted={muted}
            volume={volume}
            currentTime={currentTime}
            duration={duration || episode?.durationSeconds || 0}
            bufferedEnd={bufferedEnd}
            isFullscreen={isFullscreen}
            hasPrev={Boolean(prev)}
            hasNext={Boolean(next)}
            onTogglePlay={togglePlay}
            onSeek={(t) => {
              if (videoRef.current) videoRef.current.currentTime = t;
              setCurrentTime(t);
            }}
            onToggleMute={toggleMute}
            onVolume={changeVolume}
            onPrev={() => prev && void goTo(prev.id)}
            onNext={() => next && void goTo(next.id)}
            onToggleFullscreen={toggleFullscreen}
            onInteract={showControls}
          />
        )}

        {source && source.status !== "ok" && episode && (
          <LockedOverlay
            key={episode.id}
            episode={episode}
            status={source.status}
            seriesHref={seriesHref}
            posterUrl={series.posterUrl}
            onRetry={retry}
          />
        )}
        {ended?.type === "countdown" && (
          <NextEpisodeOverlay
            next={ended.next}
            secondsLeft={secondsLeft}
            onPlayNow={() => void goTo(ended.next.id)}
            onCancel={() => setEnded({ ...ended, startedAt: null })}
            onReplay={replay}
          />
        )}
        {ended?.type === "finished" && <SeriesFinishedOverlay seriesHref={seriesHref} ongoing={series.ongoing} onReplay={replay} />}

        {episodesOpen && (
          <EpisodesSheet
            seriesTitle={series.title}
            episodes={episodes}
            currentId={currentId}
            onSelect={(id) => (id === currentId ? setEpisodesOpen(false) : void goTo(id))}
            onClose={() => setEpisodesOpen(false)}
          />
        )}
        <span className="sr-only" aria-live="polite">
          {index >= 0 ? `Серия ${episode?.number}` : ""}
        </span>
      </div>
    </div>
  );
}
