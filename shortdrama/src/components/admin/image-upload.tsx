"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ImageUp, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { publicEnv } from "@/lib/env";
import type { ActionResult } from "@/lib/admin/context";
import { objectPath, publicObjectUrl, uploadFileError } from "@/lib/admin/storage";
import { UploadError, uploadToStorage } from "@/lib/admin/upload";
import { cn } from "@/lib/utils";

type Props = {
  bucket: "posters" | "thumbnails";
  folder: string;
  currentUrl: string | null;
  save: (url: string | null) => Promise<ActionResult>;
  aspect: "poster" | "thumbnail";
  label: string;
};

/** Uploads an image directly to Storage, then stores its public URL via `save`. */
export function ImageUpload({ bucket, folder, currentUrl, save, aspect, label }: Props) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const onFile = async (file: File) => {
    const problem = uploadFileError(bucket, file);
    if (problem) return setError(problem);
    setError(null);
    const path = objectPath(folder, file.type);
    try {
      setProgress(0);
      await uploadToStorage(bucket, path, file, setProgress);
      const result = await save(publicObjectUrl(publicEnv().NEXT_PUBLIC_SUPABASE_URL, bucket, path));
      if (!result.ok) setError(result.error);
      else router.refresh();
    } catch (e) {
      setError(e instanceof UploadError ? e.message : "Не удалось загрузить файл.");
    } finally {
      setProgress(null);
    }
  };

  const busy = progress !== null || pending;
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">{label}</p>
      <div className={cn("relative overflow-hidden rounded-xl border border-dashed border-border bg-surface", aspect === "poster" ? "aspect-[3/4] w-40" : "aspect-[9/16] w-28")}>
        {currentUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- admin preview
          <img src={currentUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          <span className="flex h-full items-center justify-center text-xs text-muted">Нет изображения</span>
        )}
        {progress !== null && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/70 text-xs">
            <Loader2 className="size-5 animate-spin" aria-hidden />
            {Math.round(progress * 100)}%
          </div>
        )}
      </div>
      <div className="flex gap-2">
        <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => input.current?.click()}>
          <ImageUp className="size-4" aria-hidden /> {currentUrl ? "Заменить" : "Загрузить"}
        </Button>
        {currentUrl && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={busy}
            aria-label="Удалить изображение"
            onClick={() =>
              startTransition(async () => {
                const result = await save(null);
                if (!result.ok) setError(result.error);
                else router.refresh();
              })
            }
          >
            <Trash2 className="size-4" aria-hidden />
          </Button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        aria-label={label}
        data-testid={`${bucket}-input`}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void onFile(file);
        }}
      />
      <p className="text-xs text-muted">JPG, PNG или WebP до 5 МБ{aspect === "poster" ? ", вертикальный 3:4" : ", 9:16"}.</p>
      {error && (
        <p role="alert" className="text-xs text-accent-text">
          {error}
        </p>
      )}
    </div>
  );
}
