export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
export const AVATAR_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** Client-side pre-check; the bucket enforces the same limits server-side. */
export function avatarFileError(file: { type: string; size: number }): string | null {
  if (!AVATAR_TYPES[file.type]) return "Поддерживаются только JPG, PNG и WebP.";
  if (file.size > AVATAR_MAX_BYTES) return "Файл больше 2 МБ.";
  if (file.size === 0) return "Файл пустой.";
  return null;
}

/** Unique object path inside the user's own folder (required by Storage policies). */
export function avatarObjectPath(userId: string, mimeType: string, now: number = Date.now()): string {
  return `${userId}/${now}.${AVATAR_TYPES[mimeType] ?? "jpg"}`;
}
