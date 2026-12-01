import type { Metadata } from "next";
import { ArrowDown, ArrowUp, Trash2, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ActionButton } from "@/components/admin/action-button";
import { AddSectionItem, CreateSectionForm, SECTION_KIND_LABELS, SectionSettings } from "@/components/admin/home-section-forms";
import {
  deleteHomeSectionAction,
  moveHomeSectionAction,
  removeSectionItemAction,
  updateHomeSectionAction,
} from "@/lib/actions/admin/catalog";
import { adminListGenres, adminListHomeSections, adminListSeries } from "@/lib/data/admin";

export const metadata: Metadata = { title: "Главная страница" };

export default async function AdminHomePage() {
  const [sections, genres, series] = await Promise.all([adminListHomeSections(), adminListGenres(), adminListSeries()]);
  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Главная страница</h1>
        <p className="mt-1 text-sm text-muted">Блоки показываются сверху вниз в этом порядке. Пустые блоки на сайте скрываются автоматически.</p>
      </div>

      <ol className="space-y-3">
        {sections.map((s) => (
          <li key={s.id} className="space-y-3 rounded-card border border-border p-4">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex gap-1">
                <ActionButton action={moveHomeSectionAction.bind(null, s.id, "up")} variant="ghost" size="icon" label="Выше">
                  <ArrowUp className="size-4" />
                </ActionButton>
                <ActionButton action={moveHomeSectionAction.bind(null, s.id, "down")} variant="ghost" size="icon" label="Ниже">
                  <ArrowDown className="size-4" />
                </ActionButton>
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{s.title}</p>
                <p className="text-xs text-muted">
                  {SECTION_KIND_LABELS[s.kind]}
                  {s.genre ? `: ${s.genre.name}` : ""}
                </p>
              </div>
              <Badge variant={s.is_active ? "default" : "outline"}>{s.is_active ? "Показывается" : "Скрыт"}</Badge>
              <ActionButton action={updateHomeSectionAction.bind(null, s.id, { is_active: !s.is_active })} variant="outline">
                {s.is_active ? "Скрыть" : "Показать"}
              </ActionButton>
              <ActionButton
                action={deleteHomeSectionAction.bind(null, s.id)}
                confirm={`Удалить блок «${s.title}»?`}
                variant="ghost"
                size="icon"
                label={`Удалить блок ${s.title}`}
              >
                <Trash2 className="size-4" />
              </ActionButton>
            </div>
            <SectionSettings id={s.id} title={s.title} itemLimit={s.item_limit} />
            {s.kind === "recommended" && (
              <div className="space-y-2 rounded-xl bg-surface p-3">
                <p className="text-sm font-medium">Сериалы в подборке</p>
                {s.items.length === 0 ? (
                  <p className="text-xs text-muted">Пусто — блок не показывается.</p>
                ) : (
                  <ul className="flex flex-wrap gap-2">
                    {s.items.map((item) => (
                      <li key={item.series_id} className="flex items-center gap-1 rounded-full bg-surface-2 py-1 pl-3 pr-1 text-sm">
                        {item.title}
                        <ActionButton action={removeSectionItemAction.bind(null, s.id, item.series_id)} variant="ghost" size="icon" label={`Убрать ${item.title}`} className="size-7">
                          <X className="size-3.5" />
                        </ActionButton>
                      </li>
                    ))}
                  </ul>
                )}
                <AddSectionItem sectionId={s.id} series={series.filter((x) => !s.items.some((i) => i.series_id === x.id)).map(({ id, title }) => ({ id, title }))} />
              </div>
            )}
          </li>
        ))}
      </ol>

      <section className="rounded-card border border-dashed border-border p-4" aria-labelledby="new-section">
        <h2 id="new-section" className="mb-3 font-semibold">
          Новый блок
        </h2>
        <CreateSectionForm genres={genres} />
      </section>
    </div>
  );
}
