"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Button } from "@/components/ui/button";
import { initialFormState } from "@/lib/auth-forms/schemas";
import { addSectionItemAction, createHomeSectionAction, updateHomeSectionAction } from "@/lib/actions/admin/catalog";
import { SelectField } from "./form-controls";

export const SECTION_KIND_LABELS: Record<string, string> = {
  continue_watching: "Продолжить просмотр (личное)",
  popular: "Популярное (по просмотрам)",
  new: "Новинки (по дате публикации)",
  most_viewed: "Самые просматриваемые за 30 дней",
  featured: "Рекомендуем (отмеченные сериалы)",
  recommended: "Ручная подборка",
  genre: "Подборка по жанру",
};

export function CreateSectionForm({ genres }: { genres: { id: string; name: string }[] }) {
  const [state, action] = useActionState(createHomeSectionAction, initialFormState);
  const [kind, setKind] = useState("popular");
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2" noValidate>
      <Field label="Заголовок" name="title" maxLength={80} defaultValue={state.values?.title} error={state.fieldErrors?.title} />
      <SelectField label="Тип" name="kind" value={kind} onChange={(e) => setKind(e.target.value)}>
        {Object.entries(SECTION_KIND_LABELS).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </SelectField>
      {kind === "genre" && (
        <SelectField label="Жанр" name="genre_id" defaultValue="" error={state.fieldErrors?.genre_id}>
          <option value="">— выберите —</option>
          {genres.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </SelectField>
      )}
      <Field label="Сколько сериалов" name="item_limit" type="number" min={1} max={50} defaultValue={state.values?.item_limit ?? 12} error={state.fieldErrors?.item_limit} />
      <div className="sm:col-span-2">
        <FormMessage state={state} className="mb-3" />
        <SubmitButton variant="secondary">Добавить блок</SubmitButton>
      </div>
    </form>
  );
}

/** Inline editor for a section's title and size. */
export function SectionSettings({ id, title, itemLimit }: { id: string; title: string; itemLimit: number }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(async () => {
          const result = await updateHomeSectionAction(id, { title: String(fd.get("title") ?? ""), item_limit: Number(fd.get("item_limit")) });
          setError(result.ok ? null : result.error);
          if (result.ok) router.refresh();
        });
      }}
    >
      <Field label="Заголовок" name="title" defaultValue={title} maxLength={80} className="min-w-48 flex-1" />
      <Field label="Кол-во" name="item_limit" type="number" min={1} max={50} defaultValue={itemLimit} className="w-24" />
      <Button type="submit" size="sm" variant="secondary" disabled={pending}>
        Сохранить
      </Button>
      {error && (
        <p role="alert" className="w-full text-xs text-accent-text">
          {error}
        </p>
      )}
    </form>
  );
}

export function AddSectionItem({ sectionId, series }: { sectionId: string; series: { id: string; title: string }[] }) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  if (series.length === 0) return <p className="text-xs text-muted">Все сериалы уже в подборке.</p>;
  return (
    <div className="flex flex-wrap items-end gap-2">
      <SelectField label="Добавить сериал" value={value} onChange={(e) => setValue(e.target.value)} className="min-w-48 flex-1">
        <option value="">— выберите —</option>
        {series.map((s) => (
          <option key={s.id} value={s.id}>
            {s.title}
          </option>
        ))}
      </SelectField>
      <Button
        type="button"
        size="sm"
        variant="secondary"
        disabled={!value || pending}
        onClick={() =>
          startTransition(async () => {
            const result = await addSectionItemAction(sectionId, value);
            setError(result.ok ? null : result.error);
            if (result.ok) {
              setValue("");
              router.refresh();
            }
          })
        }
      >
        Добавить
      </Button>
      {error && (
        <p role="alert" className="w-full text-xs text-accent-text">
          {error}
        </p>
      )}
    </div>
  );
}
