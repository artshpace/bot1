"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FileVideo, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { objectPath, uploadFileError } from "@/lib/admin/storage";
import { UploadError, readVideoDuration, uploadToStorage } from "@/lib/admin/upload";
import { setEpisodeStorageSourceAction } from "@/lib/actions/admin/episodes";

type Props = { seriesId: string; episodeId: string; hasVideo: boolean };

/** Uploads an episode video to the private `videos` bucket with progress, then links it to the episode. */
export function VideoUpload({ seriesId, episodeId, hasVideo }: Props) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const abort = useRef<AbortController | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const onFile = async (file: File) => {
    const problem = uploadFileError("videos", file);
    if (problem) return setMessage({ ok: false, text: problem });
    setMessage(null);
    const controller = new AbortController();
    abort.current = controller;
    try {
      const duration = await readVideoDuration(file);
      const path = objectPath(`${seriesId}/${episodeId}`, file.type);
      setProgress(0);
      await uploadToStorage("videos", path, file, setProgress, controller.signal);
      const result = await setEpisodeStorageSourceAction(episodeId, {
        storagePath: path,
        mimeType: file.type,
        sizeBytes: file.size,
        durationSeconds: duration,
      });
      setMessage(result.ok ? { ok: true, text: "Видео загружено." } : { ok: false, text: result.error });
      if (result.ok) router.refresh();
    } catch (e) {
      setMessage({ ok: false, text: e instanceof UploadError ? e.message : "Не удалось загрузить видео." });
    } finally {
      setProgress(null);
      abort.current = null;
    }
  };

  return (
    <div className="space-y-2">
      {progress === null ? (
        <Button type="button" variant="secondary" onClick={() => input.current?.click()}>
          <FileVideo className="size-4" aria-hidden /> {hasVideo ? "Заменить видео" : "Загрузить видео"}
        </Button>
      ) : (
        <div className="flex items-center gap-3">
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Загрузка видео">
            <div className="h-full bg-accent transition-[width]" style={{ width: `${progress * 100}%` }} />
          </div>
          <span className="w-10 text-right text-xs tabular-nums">{Math.round(progress * 100)}%</span>
          <Loader2 className="size-4 animate-spin" aria-hidden />
          <Button type="button" variant="ghost" size="icon" aria-label="Отменить загрузку" onClick={() => abort.current?.abort()}>
            <X className="size-4" />
          </Button>
        </div>
      )}
      <input
        ref={input}
        type="file"
        accept="video/mp4,video/webm,video/quicktime"
        className="sr-only"
        aria-label="Файл видео"
        data-testid="video-input"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void onFile(file);
        }}
      />
      <p className="text-xs text-muted">MP4 (H.264/AAC, 9:16) рекомендуется для всех устройств. Длительность определится автоматически.</p>
      {message && (
        <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-xs text-emerald-400" : "text-xs text-accent-text"}>
          {message.text}
        </p>
      )}
    </div>
  );
}
