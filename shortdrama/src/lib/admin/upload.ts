"use client";

import { createClient } from "@/lib/supabase/client";
import { publicEnv } from "@/lib/env";
import { type ContentBucket } from "./storage";

export class UploadError extends Error {
  override name = "UploadError";
}

/**
 * Uploads a file straight from the admin's browser to Supabase Storage
 * (bypassing the app server and its request size limit) and reports progress.
 * Storage policies allow writes to content buckets only for admins.
 */
export async function uploadToStorage(
  bucket: ContentBucket,
  path: string,
  file: File,
  onProgress?: (fraction: number) => void,
  signal?: AbortSignal,
): Promise<void> {
  const env = publicEnv();
  const { data } = await createClient().auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new UploadError("Сессия истекла. Войдите снова.");

  const url = `${env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/${bucket}/${path.split("/").map(encodeURIComponent).join("/")}`;

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.setRequestHeader("apikey", env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
    xhr.setRequestHeader("Content-Type", file.type);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.setRequestHeader("cache-control", "max-age=31536000");
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(e.loaded / e.total);
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(1);
        resolve();
      } else if (xhr.status === 413) {
        reject(new UploadError("Файл превышает лимит хранилища (см. Storage → Settings в Supabase)."));
      } else if (xhr.status === 401 || xhr.status === 403) {
        reject(new UploadError("Нет прав на загрузку. Проверьте роль администратора."));
      } else {
        reject(new UploadError(`Не удалось загрузить файл (код ${xhr.status}).`));
      }
    };
    xhr.onerror = () => reject(new UploadError("Ошибка сети при загрузке."));
    xhr.onabort = () => reject(new UploadError("Загрузка отменена."));
    signal?.addEventListener("abort", () => xhr.abort());
    xhr.send(file);
  });
}

/** Reads duration of a local video file (seconds, rounded) without uploading it. */
export function readVideoDuration(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const video = document.createElement("video");
    const url = URL.createObjectURL(file);
    const done = (value: number | null) => {
      URL.revokeObjectURL(url);
      resolve(value);
    };
    video.preload = "metadata";
    video.onloadedmetadata = () => done(Number.isFinite(video.duration) ? Math.round(video.duration) : null);
    video.onerror = () => done(null);
    video.src = url;
  });
}
