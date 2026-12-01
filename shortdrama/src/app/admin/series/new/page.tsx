import type { Metadata } from "next";
import Link from "next/link";
import { SeriesForm } from "@/components/admin/series-form";
import { createSeriesAction } from "@/lib/actions/admin/series";
import { adminListGenres } from "@/lib/data/admin";

export const metadata: Metadata = { title: "Новый сериал" };

export default async function NewSeriesPage() {
  const genres = await adminListGenres();
  return (
    <div className="max-w-2xl space-y-4">
      <Link href="/admin/series" className="text-sm text-muted hover:text-foreground">
        ← Сериалы
      </Link>
      <h1 className="text-2xl font-bold">Новый сериал</h1>
      <p className="text-sm text-muted">Постер и серии добавляются после создания.</p>
      <SeriesForm action={createSeriesAction} genres={genres} submitLabel="Создать сериал" />
    </div>
  );
}
