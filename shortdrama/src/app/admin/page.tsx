import Link from "next/link";
import { adminDashboardStats } from "@/lib/data/admin";
import { formatViews } from "@/lib/format";

export default async function AdminDashboard() {
  const s = await adminDashboardStats();
  const completionRate = s.views_total > 0 ? Math.round((s.completed_views / s.views_total) * 100) : 0;
  const tiles = [
    { label: "Пользователи", value: s.users_total, sub: `+${s.users_last_7d} за 7 дней` },
    { label: "Просмотры", value: s.views_total, sub: `+${s.views_last_7d} за 7 дней` },
    { label: "Досмотрено", value: s.completed_views, sub: `${completionRate}% от просмотров` },
    { label: "Сериалы", value: s.series_total, sub: `${s.series_published} опубликовано · ${s.episodes_total} серий` },
  ];

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold">Обзор</h1>
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-card border border-border bg-surface p-4">
            <dt className="text-sm text-muted">{t.label}</dt>
            <dd className="mt-1 text-3xl font-extrabold tabular-nums">{formatViews(t.value)}</dd>
            <dd className="mt-1 text-xs text-muted">{t.sub}</dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="top-series">
          <h2 id="top-series" className="mb-3 text-lg font-bold">
            Популярные сериалы
          </h2>
          <TopTable
            empty="Просмотров пока нет."
            head={["Сериал", "Просмотры"]}
            rows={s.top_series.map((r) => ({ key: r.id, href: `/admin/series/${r.id}`, cells: [r.title, r.views_count] }))}
          />
        </section>
        <section aria-labelledby="top-episodes">
          <h2 id="top-episodes" className="mb-3 text-lg font-bold">
            Самые просматриваемые серии
          </h2>
          <TopTable
            empty="Просмотров пока нет."
            head={["Серия", "Просмотры", "Досмотрели"]}
            rows={s.top_episodes.map((r) => ({
              key: r.id,
              href: `/admin/episodes/${r.id}`,
              cells: [`${r.series_title} · ${r.episode_number}`, r.views_count, r.completed_views],
            }))}
          />
        </section>
      </div>
    </div>
  );
}

function TopTable({ head, rows, empty }: { head: string[]; rows: { key: string; href: string; cells: (string | number)[] }[]; empty: string }) {
  if (rows.length === 0) return <p className="text-sm text-muted">{empty}</p>;
  return (
    <div className="overflow-x-auto rounded-card border border-border">
      <table className="w-full text-sm">
        <thead className="bg-surface text-left text-muted">
          <tr>
            {head.map((h, i) => (
              <th key={h} scope="col" className={i === 0 ? "px-3 py-2 font-medium" : "px-3 py-2 text-right font-medium"}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border/60">
          {rows.map((r) => (
            <tr key={r.key}>
              {r.cells.map((c, i) => (
                <td key={i} className={i === 0 ? "px-3 py-2" : "px-3 py-2 text-right tabular-nums"}>
                  {i === 0 ? (
                    <Link href={r.href} className="hover:underline">
                      {c}
                    </Link>
                  ) : (
                    c
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
