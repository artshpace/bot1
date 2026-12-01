import { connection } from "next/server";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { SetupNotice } from "@/components/setup-notice";

// Stage 1 placeholder: verifies the app <-> database wiring with real data.
// Replaced by the full home screen in Stage 2.
export default async function HomePage() {
  await connection(); // always render per request (config and data are runtime values)
  if (!isSupabaseConfigured()) {
    return <SetupNotice />;
  }

  const supabase = await createClient();
  const { data: genres, error } = await supabase
    .from("genres")
    .select("id, name, slug")
    .order("sort_order");

  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 py-10">
      <h1 className="text-3xl font-bold tracking-tight">
        Short<span className="text-accent">Drama</span>
      </h1>
      <p className="mt-2 text-muted">Фундамент готов. Подключение к базе данных:</p>

      {error ? (
        <p role="alert" className="mt-6 rounded-card border border-accent/40 bg-accent/10 p-4 text-sm">
          Не удалось загрузить данные: {error.message}
        </p>
      ) : (
        <ul className="mt-6 flex flex-wrap gap-2">
          {genres.map((g) => (
            <li key={g.id} className="rounded-full bg-surface-2 px-3 py-1 text-sm">
              {g.name}
            </li>
          ))}
          {genres.length === 0 && (
            <li className="text-sm text-muted">Жанров нет — выполните supabase/seed.sql.</li>
          )}
        </ul>
      )}
    </main>
  );
}
