import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/feedback/empty-state";
import { SeriesGrid } from "@/components/series/series-grid";
import { requireUser } from "@/lib/auth";
import { getFavorites } from "@/lib/data/user";

export const metadata: Metadata = { title: "Избранное" };

export default async function FavoritesPage() {
  await connection();
  const user = await requireUser("/favorites");
  const favorites = await getFavorites(user.id);

  return (
    <div className="mx-auto max-w-6xl px-4 pt-6">
      <h1 className="text-2xl font-bold">Избранное</h1>
      {favorites.length === 0 ? (
        <EmptyState
          icon={Heart}
          title="Здесь пока пусто"
          description="Нажмите на сердечко на странице сериала, чтобы сохранить его сюда."
          action={
            <Button asChild variant="secondary">
              <Link href="/catalog">Открыть каталог</Link>
            </Button>
          }
        />
      ) : (
        <div className="mt-5">
          <SeriesGrid items={favorites} />
        </div>
      )}
    </div>
  );
}
