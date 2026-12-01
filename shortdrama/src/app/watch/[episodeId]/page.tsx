import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { WatchPlayer } from "@/components/player/watch-player";
import { SetupNotice } from "@/components/setup-notice";
import { getCurrentUser } from "@/lib/auth";
import { getWatchContext } from "@/lib/data/watch";
import { isSupabaseConfigured } from "@/lib/env";

export async function generateMetadata({ params }: PageProps<"/watch/[episodeId]">): Promise<Metadata> {
  if (!isSupabaseConfigured()) return { title: "Просмотр" };
  const user = await getCurrentUser();
  const ctx = await getWatchContext((await params).episodeId, user?.id ?? null);
  const episode = ctx?.episodes.find((e) => e.id === ctx.currentId);
  return ctx && episode ? { title: `Серия ${episode.number} · ${ctx.series.title}` } : { title: "Серия не найдена" };
}

export default async function WatchPage({ params }: PageProps<"/watch/[episodeId]">) {
  await connection();
  if (!isSupabaseConfigured()) {
    return <SetupNotice />;
  }

  const { episodeId } = await params;
  const user = await getCurrentUser();
  const ctx = await getWatchContext(episodeId, user?.id ?? null);
  if (!ctx) {
    notFound();
  }

  return (
    <WatchPlayer
      // Remount when navigating to a different series' episode from outside the player.
      key={ctx.series.id}
      series={ctx.series}
      episodes={ctx.episodes}
      initialEpisodeId={ctx.currentId}
      initialSource={ctx.source}
      saved={ctx.saved}
      userId={user?.id ?? null}
    />
  );
}
