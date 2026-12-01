import type { EpisodeListItem } from "@/lib/data/types";

export type EpisodeAccessLabel = { label: string; locked: boolean };

/** Human-readable availability of an episode for the current viewer. */
export function episodeAccessLabel(episode: Pick<EpisodeListItem, "access" | "accessType" | "price">): EpisodeAccessLabel {
  if (episode.access === "ok") {
    return { label: episode.accessType === "free" ? "Бесплатно" : "Доступно", locked: false };
  }
  switch (episode.accessType) {
    case "subscription":
      return { label: "По подписке", locked: true };
    case "coins":
      return { label: `${episode.price} монет`, locked: true };
    default:
      return { label: "Закрыто", locked: true };
  }
}
