"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/forms/field";
import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { setAvatarAction, updatePasswordAction, updateProfileAction } from "@/lib/actions/profile";
import { PASSWORD_MAX, PASSWORD_MIN, initialFormState, type FormState } from "@/lib/auth-forms/schemas";
import { createClient } from "@/lib/supabase/client";
import { AVATAR_MAX_BYTES, avatarFileError, avatarObjectPath } from "@/lib/profile/avatar";
import { Avatar } from "./avatar";

export function ProfileNameForm({ username }: { username: string }) {
  const [state, action] = useActionState(updateProfileAction, initialFormState);
  return (
    <form action={action} className="space-y-3" noValidate>
      <Field
        label="Имя"
        name="username"
        autoComplete="nickname"
        maxLength={40}
        required
        defaultValue={state.values?.username ?? username}
        error={state.fieldErrors?.username}
      />
      <FormMessage state={state} />
      <SubmitButton variant="secondary">Сохранить</SubmitButton>
    </form>
  );
}

export function PasswordForm() {
  const [state, action] = useActionState(updatePasswordAction, initialFormState);
  return (
    <form action={action} className="space-y-3" noValidate>
      <Field
        label="Новый пароль"
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={PASSWORD_MIN}
        maxLength={PASSWORD_MAX}
        required
        hint={`Не короче ${PASSWORD_MIN} символов`}
        error={state.fieldErrors?.password}
      />
      <Field label="Повторите пароль" name="confirm" type="password" autoComplete="new-password" required error={state.fieldErrors?.confirm} />
      <FormMessage state={state} />
      <SubmitButton variant="secondary">Сменить пароль</SubmitButton>
    </form>
  );
}

export function AvatarForm({ userId, avatarUrl, name }: { userId: string; avatarUrl: string | null; name: string }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<FormState>(initialFormState);
  const [pending, startTransition] = useTransition();

  const removeOldFiles = async (keepPath: string | null) => {
    const storage = createClient().storage.from("avatars");
    const { data } = await storage.list(userId);
    const stale = (data ?? []).map((f) => `${userId}/${f.name}`).filter((p) => p !== keepPath);
    if (stale.length) await storage.remove(stale);
  };

  const upload = (file: File) =>
    startTransition(async () => {
      const problem = avatarFileError(file);
      if (problem) {
        setState({ status: "error", message: problem });
        return;
      }
      const path = avatarObjectPath(userId, file.type);
      const storage = createClient().storage.from("avatars");
      const { error } = await storage.upload(path, file, { contentType: file.type, upsert: false, cacheControl: "31536000" });
      if (error) {
        setState({ status: "error", message: "Не удалось загрузить изображение." });
        return;
      }
      const { data } = storage.getPublicUrl(path);
      const result = await setAvatarAction(data.publicUrl);
      if (!result.ok) {
        setState({ status: "error", message: "Не удалось сохранить аватар." });
        return;
      }
      await removeOldFiles(path);
      setState({ status: "success", message: "Аватар обновлён." });
      router.refresh();
    });

  const remove = () =>
    startTransition(async () => {
      const result = await setAvatarAction(null);
      if (result.ok) await removeOldFiles(null);
      setState(result.ok ? { status: "success", message: "Аватар удалён." } : { status: "error", message: "Не удалось удалить аватар." });
      router.refresh();
    });

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-4">
        <Avatar url={avatarUrl} name={name} size="lg" />
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" disabled={pending} onClick={() => inputRef.current?.click()}>
            {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
            Загрузить фото
          </Button>
          {avatarUrl && (
            <Button type="button" variant="ghost" disabled={pending} onClick={remove}>
              Удалить
            </Button>
          )}
        </div>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        aria-label="Файл аватара"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) upload(file);
        }}
      />
      <p className="text-xs text-muted">JPG, PNG или WebP, до {AVATAR_MAX_BYTES / 1024 / 1024} МБ.</p>
      <FormMessage state={state} />
    </div>
  );
}
