"use client";

import { useActionState, useState } from "react";
import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { initialFormState, type FormState } from "@/lib/auth-forms/schemas";
import { slugify } from "@/lib/admin/slug";
import { cn } from "@/lib/utils";
import { CheckboxField, SelectField, TextareaField } from "./form-controls";

type Genre = { id: string; name: string };
type Initial = {
  title: string;
  slug: string;
  description: string | null;
  status: "ongoing" | "completed";
  is_published: boolean;
  is_featured: boolean;
  genreIds: string[];
};

type Props = {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  genres: Genre[];
  initial?: Initial;
  submitLabel: string;
};

export function SeriesForm({ action, genres, initial, submitLabel }: Props) {
  const [state, formAction] = useActionState(action, initialFormState);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(initial));
  const [selected, setSelected] = useState<string[]>(initial?.genreIds ?? []);

  const toggleGenre = (id: string) =>
    setSelected((cur) => (cur.includes(id) ? cur.filter((g) => g !== id) : cur.length >= 5 ? cur : [...cur, id]));

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <Field
        label="Название"
        name="title"
        required
        maxLength={200}
        value={title}
        onChange={(e) => {
          setTitle(e.target.value);
          if (!slugTouched) setSlug(slugify(e.target.value));
        }}
        error={state.fieldErrors?.title}
      />
      <Field
        label="Адрес (slug)"
        name="slug"
        required
        maxLength={80}
        value={slug}
        onChange={(e) => {
          setSlugTouched(true);
          setSlug(e.target.value);
        }}
        hint={`Страница сериала: /series/${slug || "…"}`}
        error={state.fieldErrors?.slug}
      />
      <TextareaField
        label="Описание сюжета"
        name="description"
        maxLength={5000}
        defaultValue={state.values?.description ?? initial?.description ?? ""}
        error={state.fieldErrors?.description}
      />
      <SelectField label="Статус" name="status" defaultValue={state.values?.status ?? initial?.status ?? "ongoing"}>
        <option value="ongoing">Выходит</option>
        <option value="completed">Завершён</option>
      </SelectField>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Жанры</legend>
        <p className="text-xs text-muted">Первый выбранный — основной (показывается на карточке). До 5 жанров.</p>
        <div className="flex flex-wrap gap-2">
          {genres.map((g) => {
            const index = selected.indexOf(g.id);
            return (
              <button
                key={g.id}
                type="button"
                aria-pressed={index !== -1}
                onClick={() => toggleGenre(g.id)}
                className={cn(
                  "rounded-full border px-3 py-1.5 text-sm transition-colors",
                  index !== -1 ? "border-accent bg-accent/15 text-foreground" : "border-border text-muted hover:text-foreground",
                )}
              >
                {g.name}
                {index === 0 && <span className="ml-1 text-xs text-accent-text">основной</span>}
              </button>
            );
          })}
        </div>
        {selected.map((id) => (
          <input key={id} type="hidden" name="genreIds" value={id} />
        ))}
        {state.fieldErrors?.genreIds && <p className="text-xs text-accent-text">{state.fieldErrors.genreIds}</p>}
      </fieldset>

      <CheckboxField name="is_published" label="Опубликован" hint="Виден зрителям в каталоге" defaultChecked={initial?.is_published ?? false} />
      <CheckboxField name="is_featured" label="Рекомендуем" hint="Попадает в блок «Рекомендуем» на главной" defaultChecked={initial?.is_featured ?? false} />

      <FormMessage state={state} />
      <SubmitButton>{submitLabel}</SubmitButton>
    </form>
  );
}
