import type { Metadata } from "next";
import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { ActionButton } from "@/components/admin/action-button";
import { GenreForm } from "@/components/admin/genre-form";
import { deleteGenreAction, moveGenreAction, saveGenreAction } from "@/lib/actions/admin/catalog";
import { adminListGenres } from "@/lib/data/admin";

export const metadata: Metadata = { title: "Жанры" };

export default async function AdminGenresPage() {
  const genres = await adminListGenres();
  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-2xl font-bold">Жанры</h1>
      <section className="rounded-card border border-border p-4" aria-labelledby="new-genre">
        <h2 id="new-genre" className="mb-3 font-semibold">
          Новый жанр
        </h2>
        <GenreForm action={saveGenreAction.bind(null, null)} submitLabel="Добавить" />
      </section>

      <ul className="divide-y divide-border/60 rounded-card border border-border">
        {genres.map((g) => (
          <li key={g.id} className="flex flex-wrap items-end gap-3 p-3">
            <div className="flex gap-1 self-center">
              <ActionButton action={moveGenreAction.bind(null, g.id, "up")} variant="ghost" size="icon" label={`${g.name}: выше`}>
                <ArrowUp className="size-4" />
              </ActionButton>
              <ActionButton action={moveGenreAction.bind(null, g.id, "down")} variant="ghost" size="icon" label={`${g.name}: ниже`}>
                <ArrowDown className="size-4" />
              </ActionButton>
            </div>
            <div className="min-w-0 flex-1">
              <GenreForm key={`${g.name}-${g.slug}`} action={saveGenreAction.bind(null, g.id)} initial={g} submitLabel="Сохранить" />
            </div>
            <ActionButton
              action={deleteGenreAction.bind(null, g.id)}
              confirm={`Удалить жанр «${g.name}»? Он исчезнет у всех сериалов, подборка жанра на главной тоже будет удалена.`}
              variant="ghost"
              size="icon"
              label={`Удалить жанр ${g.name}`}
            >
              <Trash2 className="size-4" />
            </ActionButton>
          </li>
        ))}
      </ul>
    </div>
  );
}
