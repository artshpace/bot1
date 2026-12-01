"use client";

import { useEffect, type RefObject } from "react";
import type { PlaybackSource } from "@/lib/player/types";

type HlsInstance = { destroy(): void };

/**
 * Attaches a playback source to a <video>. Progressive files use the native
 * element (HTTP Range requests, nothing preloaded beyond metadata); HLS uses
 * native support (Safari/iOS) or lazily loads hls.js.
 */
export function useVideoSource(
  videoRef: RefObject<HTMLVideoElement | null>,
  source: PlaybackSource | null,
  onFatalError: () => void,
) {
  const url = source?.status === "ok" ? source.url : null;
  const kind = source?.status === "ok" ? source.kind : null;

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !url) return;

    let hls: HlsInstance | null = null;
    let cancelled = false;

    if (kind === "hls" && !video.canPlayType("application/vnd.apple.mpegurl")) {
      import("hls.js")
        .then(({ default: Hls }) => {
          if (cancelled) return;
          if (!Hls.isSupported()) {
            onFatalError();
            return;
          }
          const instance = new Hls({ maxBufferLength: 20 });
          instance.on(Hls.Events.ERROR, (_event, data) => {
            if (data.fatal) onFatalError();
          });
          instance.loadSource(url);
          instance.attachMedia(video);
          hls = instance;
        })
        .catch(onFatalError);
    } else {
      video.src = url;
      video.load();
    }

    return () => {
      cancelled = true;
      hls?.destroy();
      video.removeAttribute("src");
      video.load();
    };
    // onFatalError is intentionally excluded: a new callback identity must not reload the video.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoRef, url, kind]);
}
