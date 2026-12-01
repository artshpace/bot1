import { z } from "zod";
import type { LocalProgressStore } from "./local";

export const guestProgressItemSchema = z.object({
  seriesId: z.uuid(),
  episodeId: z.uuid(),
  positionSeconds: z.number().min(0).max(36_000),
  completionPercent: z.number().int().min(0).max(100),
  updatedAt: z.iso.datetime({ offset: true }),
});
export const guestProgressImportSchema = z.array(guestProgressItemSchema).max(50);

export type GuestProgressItem = z.infer<typeof guestProgressItemSchema>;

export function storeToImportItems(store: LocalProgressStore): GuestProgressItem[] {
  return Object.entries(store).map(([seriesId, p]) => ({
    seriesId,
    episodeId: p.episodeId,
    positionSeconds: p.positionSeconds,
    completionPercent: Math.round(p.completionPercent),
    updatedAt: p.updatedAt,
  }));
}

/** Keeps guest entries that are newer than what the account already has for the same episode. */
export function selectProgressToImport(
  local: GuestProgressItem[],
  existing: { episode_id: string; updated_at: string }[],
): GuestProgressItem[] {
  const serverTime = new Map(existing.map((row) => [row.episode_id, Date.parse(row.updated_at)]));
  return local.filter((item) => {
    const server = serverTime.get(item.episodeId);
    return server === undefined || Date.parse(item.updatedAt) > server;
  });
}
