/** Storage layout and limits for admin uploads (mirrors bucket settings in migrations). */
export const BUCKETS = {
  posters: { maxBytes: 5 * 1024 * 1024, types: ["image/jpeg", "image/png", "image/webp"] },
  thumbnails: { maxBytes: 5 * 1024 * 1024, types: ["image/jpeg", "image/png", "image/webp"] },
  videos: { maxBytes: 500 * 1024 * 1024, types: ["video/mp4", "video/webm", "video/quicktime"] },
} as const;

export type ContentBucket = keyof typeof BUCKETS;

const EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
};

export function uploadFileError(bucket: ContentBucket, file: { type: string; size: number }): string | null {
  const rules = BUCKETS[bucket];
  if (!(rules.types as readonly string[]).includes(file.type)) {
    return bucket === "videos" ? "Поддерживаются MP4, WebM и MOV." : "Поддерживаются JPG, PNG и WebP.";
  }
  if (file.size === 0) return "Файл пустой.";
  if (file.size > rules.maxBytes) return `Файл больше ${Math.round(rules.maxBytes / 1024 / 1024)} МБ.`;
  return null;
}

/** e.g. objectPath("<series>", "image/webp") → "<series>/1733000000000.webp" */
export function objectPath(folder: string, mimeType: string, now: number = Date.now()): string {
  return `${folder}/${now}.${EXT[mimeType] ?? "bin"}`;
}

export function publicObjectUrl(supabaseUrl: string, bucket: string, path: string): string {
  return `${supabaseUrl}/storage/v1/object/public/${bucket}/${path.split("/").map(encodeURIComponent).join("/")}`;
}

/** Inverse of publicObjectUrl for files of this project; null for external URLs. */
export function pathFromPublicUrl(supabaseUrl: string, bucket: string, url: string | null): string | null {
  if (!url) return null;
  const prefix = `${supabaseUrl}/storage/v1/object/public/${bucket}/`;
  if (!url.startsWith(prefix)) return null;
  const path = url.slice(prefix.length).split("?")[0];
  try {
    return path.split("/").map(decodeURIComponent).join("/");
  } catch {
    return null;
  }
}
