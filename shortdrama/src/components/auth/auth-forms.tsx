"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { authHref } from "@/lib/auth-forms/links";
import { requestPasswordResetAction, signInAction, signUpAction } from "@/lib/actions/auth";
import { PASSWORD_MAX, PASSWORD_MIN, initialFormState } from "@/lib/auth-forms/schemas";

export function SignInForm({ next }: { next: string }) {
  const [state, action] = useActionState(signInAction, initialFormState);
  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="next" value={next} />
      <Field
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        defaultValue={state.values?.email}
        error={state.fieldErrors?.email}
      />
      <Field label="Пароль" name="password" type="password" autoComplete="current-password" required error={state.fieldErrors?.password} />
      <FormMessage state={state} />
      <SubmitButton className="w-full">Войти</SubmitButton>
      <p className="text-center text-sm">
        <Link href={authHref("reset", next)} className="text-muted hover:text-foreground">
          Забыли пароль?
        </Link>
      </p>
    </form>
  );
}

export function SignUpForm({ next }: { next: string }) {
  const [state, action] = useActionState(signUpAction, initialFormState);
  if (state.status === "success") {
    return <FormMessage state={state} />;
  }
  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="next" value={next} />
      <Field
        label="Имя"
        name="username"
        autoComplete="nickname"
        required
        maxLength={40}
        defaultValue={state.values?.username}
        error={state.fieldErrors?.username}
      />
      <Field
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        defaultValue={state.values?.email}
        error={state.fieldErrors?.email}
      />
      <Field
        label="Пароль"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        minLength={PASSWORD_MIN}
        maxLength={PASSWORD_MAX}
        hint={`Не короче ${PASSWORD_MIN} символов`}
        error={state.fieldErrors?.password}
      />
      <FormMessage state={state} />
      <SubmitButton className="w-full">Создать аккаунт</SubmitButton>
    </form>
  );
}

export function ResetPasswordForm({ next }: { next: string }) {
  const [state, action] = useActionState(requestPasswordResetAction, initialFormState);
  return (
    <form action={action} className="space-y-4" noValidate>
      <p className="text-sm text-muted">Укажите email — мы пришлём ссылку для смены пароля.</p>
      <Field
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        inputMode="email"
        required
        defaultValue={state.values?.email}
        error={state.fieldErrors?.email}
      />
      <FormMessage state={state} />
      <SubmitButton className="w-full">Отправить ссылку</SubmitButton>
      <p className="text-center text-sm">
        <Link href={authHref("signin", next)} className="text-muted hover:text-foreground">
          Вернуться ко входу
        </Link>
      </p>
    </form>
  );
}
