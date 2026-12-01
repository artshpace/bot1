import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EpisodeForm } from "@/components/admin/episode-form";
import { createEpisodeAction } from "@/lib/actions/admin/episodes";
import { adminGetSeries, adminNextEpisodeNumber } from "@/lib/data/admin";
import { isUuid } from "@/lib/data/watch";

export const metadata: Metadata = { title: "Новая серия" };

/** MVP rule: the first three episodes of a series are free, the rest locked. */
const FREE_EPISODES = 3;

export default async function NewEpisodePage({ params }: PageProps<"/admin/series/[id]/episodes/new">) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [detail, number] = await Promise.all([adminGetSeries(id), adminNextEpisodeNumber(id)]);
  if (!detail) notFound();

  return (
    <div className="max-w-2xl space-y-4">
      <Link href={`/admin/series/${id}`} className="text-sm text-muted hover:text-foreground">
        ← {detail.series.title}
      </Link>
      <h1 className="text-2xl font-bold">Новая серия</h1>
      <p className="text-sm text-muted">Видео и миниатюра загружаются на следующем шаге.</p>
      <EpisodeForm
        action={createEpisodeAction.bind(null, id)}
        initial={{
          episode_number: number,
          title: null,
          description: null,
          duration_seconds: 0,
          access_type: number <= FREE_EPISODES ? "free" : "locked",
          price: 0,
          is_published: false,
        }}
        submitLabel="Создать серию"
      />
    </div>
  );
}
