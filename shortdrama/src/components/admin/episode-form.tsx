"use client";

import { useActionState, useState } from "react";
import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { initialFormState, type FormState } from "@/lib/auth-forms/schemas";
import { CheckboxField, SelectField, TextareaField } from "./form-controls";

type Initial = {
  episode_number: number;
  title: string | null;
  description: string | null;
  duration_seconds: number;
  access_type: "free" | "locked" | "subscription" | "coins";
  price: number;
  is_published: boolean;
};

type Props = {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  initial: Initial;
  submitLabel: string;
};

export const ACCESS_LABELS: Record<Initial["access_type"], string> = {
  free: "Бесплатно",
  locked: "Закрыто",
  subscription: "По подписке",
  coins: "За монеты",
};

export function EpisodeForm({ action, initial, submitLabel }: Props) {
  const [state, formAction] = useActionState(action, initialFormState);
  const [access, setAccess] = useState(initial.access_type);
  const v = state.values;

  return (
    <form action={formAction} className="space-y-4" noValidate>
      <div className="grid grid-cols-2 gap-3">
        <Field
          label="Номер серии"
          name="episode_number"
          type="number"
          min={1}
          required
          defaultValue={v?.episode_number ?? initial.episode_number}
          error={state.fieldErrors?.episode_number}
        />
        <Field
          label="Длительность, сек"
          name="duration_seconds"
          type="number"
          min={0}
          max={3600}
          defaultValue={v?.duration_seconds ?? initial.duration_seconds}
          hint="Заполняется при загрузке видео"
          error={state.fieldErrors?.duration_seconds}
        />
      </div>
      <Field label="Название (необязательно)" name="title" maxLength={200} defaultValue={v?.title ?? initial.title ?? ""} error={state.fieldErrors?.title} />
      <TextareaField
        label="Описание (необязательно)"
        name="description"
        maxLength={2000}
        defaultValue={v?.description ?? initial.description ?? ""}
        error={state.fieldErrors?.description}
      />
      <div className="grid grid-cols-2 gap-3">
        <SelectField label="Доступ" name="access_type" value={access} onChange={(e) => setAccess(e.target.value as Initial["access_type"])}>
          {Object.entries(ACCESS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </SelectField>
        <Field
          label="Цена, монет"
          name="price"
          type="number"
          min={0}
          disabled={access !== "coins"}
          defaultValue={v?.price ?? initial.price}
          error={state.fieldErrors?.price}
        />
      </div>
      {access !== "coins" && <input type="hidden" name="price" value="0" />}
      <CheckboxField name="is_published" label="Опубликована" hint="Видна зрителям (если опубликован и сам сериал)" defaultChecked={initial.is_published} />
      <FormMessage state={state} />
      <SubmitButton>{submitLabel}</SubmitButton>
    </form>
  );
}
