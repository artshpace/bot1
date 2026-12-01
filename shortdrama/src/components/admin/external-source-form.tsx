"use client";

import { useActionState } from "react";
import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { initialFormState, type FormState } from "@/lib/auth-forms/schemas";
import { SelectField } from "./form-controls";

type Props = {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  initial: { kind: "external" | "hls"; url: string } | null;
};

export function ExternalSourceForm({ action, initial }: Props) {
  const [state, formAction] = useActionState(action, initialFormState);
  return (
    <form action={formAction} className="space-y-3" noValidate>
      <div className="grid gap-3 sm:grid-cols-[160px_1fr]">
        <SelectField label="Тип" name="kind" defaultValue={state.values?.kind ?? initial?.kind ?? "external"}>
          <option value="external">Файл (MP4)</option>
          <option value="hls">HLS (.m3u8)</option>
        </SelectField>
        <Field
          label="Ссылка https://"
          name="url"
          type="url"
          inputMode="url"
          placeholder="https://cdn.example.com/episode.mp4"
          defaultValue={state.values?.url ?? initial?.url ?? ""}
          error={state.fieldErrors?.url}
        />
      </div>
      <FormMessage state={state} />
      <SubmitButton variant="secondary">Сохранить ссылку</SubmitButton>
    </form>
  );
}
