"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { publicEnv } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { authErrorMessage } from "@/lib/auth-forms/errors";
import { formValues, newPasswordSchema, profileSchema, toFieldErrors, type FormState } from "@/lib/auth-forms/schemas";
import { guestProgressImportSchema, selectProgressToImport } from "@/lib/progress/import";

const UNAUTHORIZED: FormState = { status: "error", message: "Сессия истекла. Войдите снова." };

export async function updateProfileAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return UNAUTHORIZED;
  const values = formValues(formData, ["username"]);
  const parsed = profileSchema.safeParse({ username: formData.get("username") });
  if (!parsed.success) {
    return { status: "error", fieldErrors: toFieldErrors(parsed.error), values };
  }
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ username: parsed.data.username }).eq("id", user.id);
  if (error) {
    return { status: "error", message: "Не удалось сохранить имя.", values };
  }
  revalidatePath("/", "layout");
  return { status: "success", message: "Имя сохранено.", values };
}

export async function updatePasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) return UNAUTHORIZED;
  const parsed = newPasswordSchema.safeParse({ password: formData.get("password"), confirm: formData.get("confirm") });
  if (!parsed.success) {
    return { status: "error", fieldErrors: toFieldErrors(parsed.error) };
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    return { status: "error", message: authErrorMessage(error) };
  }
  return { status: "success", message: "Пароль изменён." };
}

/**
 * Stores the avatar URL after the browser uploaded the file to
 * avatars/<user-id>/… (Storage policies restrict the folder). Only URLs of
 * that folder in this project's public bucket are accepted.
 */
export async function setAvatarAction(avatarUrl: string | null): Promise<{ ok: boolean }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false };
  const prefix = `${publicEnv().NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/avatars/${user.id}/`;
  if (avatarUrl !== null && (!avatarUrl.startsWith(prefix) || avatarUrl.length > 500 || /[\s"'<>]/.test(avatarUrl))) {
    return { ok: false };
  }
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ avatar_url: avatarUrl }).eq("id", user.id);
  if (error) return { ok: false };
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Moves guest progress (localStorage) into the account after sign-in. */
export async function importGuestProgressAction(input: unknown): Promise<{ ok: boolean; imported: number }> {
  const user = await getCurrentUser();
  const parsed = guestProgressImportSchema.safeParse(input);
  if (!user || !parsed.success) return { ok: false, imported: 0 };
  if (parsed.data.length === 0) return { ok: true, imported: 0 };

  const supabase = await createClient();
  const { data: existing, error } = await supabase
    .from("watch_progress")
    .select("episode_id, updated_at")
    .eq("user_id", user.id)
    .in("episode_id", parsed.data.map((i) => i.episodeId));
  if (error) return { ok: false, imported: 0 };

  const toImport = selectProgressToImport(parsed.data, existing);
  // One upsert per item: an entry for an episode that was unpublished since
  // must not make the whole import fail.
  const results = await Promise.all(
    toImport.map((item) =>
      supabase.from("watch_progress").upsert(
        {
          user_id: user.id,
          series_id: item.seriesId,
          episode_id: item.episodeId,
          position_seconds: item.positionSeconds,
          completion_percent: item.completionPercent,
          is_completed: item.completionPercent >= 95,
        },
        { onConflict: "user_id,episode_id" },
      ),
    ),
  );
  revalidatePath("/", "layout");
  return { ok: true, imported: results.filter((r) => !r.error).length };
}

export async function clearHistoryAction(): Promise<{ ok: boolean }> {
  const user = await getCurrentUser();
  if (!user) return { ok: false };
  const supabase = await createClient();
  const { error } = await supabase.from("watch_progress").delete().eq("user_id", user.id);
  if (error) return { ok: false };
  revalidatePath("/history");
  revalidatePath("/");
  return { ok: true };
}
