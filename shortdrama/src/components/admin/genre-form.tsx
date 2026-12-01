"use client";

import { useActionState, useState } from "react";
import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { initialFormState, type FormState } from "@/lib/auth-forms/schemas";
import { slugify } from "@/lib/admin/slug";

type Props = {
  action: (state: FormState, formData: FormData) => Promise<FormState>;
  initial?: { name: string; slug: string };
  submitLabel: string;
};

export function GenreForm({ action, initial, submitLabel }: Props) {
  const [state, formAction] = useActionState(action, initialFormState);
  const [name, setName] = useState(initial?.name ?? "");
  const [slug, setSlug] = useState(initial?.slug ?? "");
  const [touched, setTouched] = useState(Boolean(initial));
  const [handled, setHandled] = useState(state);
  // Clear the "new genre" form after a successful submit (adjusting state during render).
  if (handled !== state) {
    setHandled(state);
    if (state.status === "success" && !initial) {
      setName("");
      setSlug("");
      setTouched(false);
    }
  }

  return (
    <form action={formAction} className="flex flex-wrap items-end gap-3" noValidate>
      <Field
        label="Название"
        name="name"
        value={name}
        maxLength={60}
        className="min-w-40 flex-1"
        onChange={(e) => {
          setName(e.target.value);
          if (!touched) setSlug(slugify(e.target.value));
        }}
        error={state.fieldErrors?.name}
      />
      <Field
        label="Адрес"
        name="slug"
        value={slug}
        maxLength={80}
        className="min-w-40 flex-1"
        onChange={(e) => {
          setTouched(true);
          setSlug(e.target.value);
        }}
        error={state.fieldErrors?.slug}
      />
      <SubmitButton variant="secondary">{submitLabel}</SubmitButton>
      <FormMessage state={state} className="w-full" />
    </form>
  );
}
