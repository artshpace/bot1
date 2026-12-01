"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { publicEnv } from "@/lib/env";
import { safeRedirectPath, ROUTES } from "@/lib/routes";
import { createClient } from "@/lib/supabase/server";
import { authErrorMessage } from "@/lib/auth-forms/errors";
import {
  formValues,
  resetRequestSchema,
  signInSchema,
  signUpSchema,
  toFieldErrors,
  type FormState,
} from "@/lib/auth-forms/schemas";

function callbackUrl(next: string): string {
  const url = new URL("/auth/callback", publicEnv().NEXT_PUBLIC_SITE_URL);
  url.searchParams.set("next", safeRedirectPath(next, ROUTES.profile));
  return url.toString();
}

export async function signInAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = formValues(formData, ["email"]);
  const parsed = signInSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) {
    return { status: "error", fieldErrors: toFieldErrors(parsed.error), values };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error || !data.user) {
    return { status: "error", message: authErrorMessage(error), values };
  }

  const { data: profile } = await supabase.from("profiles").select("is_blocked").eq("id", data.user.id).maybeSingle();
  if (profile?.is_blocked) {
    await supabase.auth.signOut();
    return { status: "error", message: authErrorMessage({ code: "user_banned" }), values };
  }

  // Session changed: re-render layouts (header avatar, guest progress import).
  revalidatePath("/", "layout");
  redirect(safeRedirectPath(String(formData.get("next") ?? ""), ROUTES.profile));
}

export async function signUpAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = formValues(formData, ["email", "username"]);
  const parsed = signUpSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    username: formData.get("username"),
  });
  if (!parsed.success) {
    return { status: "error", fieldErrors: toFieldErrors(parsed.error), values };
  }

  const next = String(formData.get("next") ?? "");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: { emailRedirectTo: callbackUrl(next), data: { full_name: parsed.data.username } },
  });
  if (error) {
    return { status: "error", message: authErrorMessage(error), values };
  }

  // Email confirmation disabled in Supabase → the user is signed in immediately.
  if (data.session) {
    revalidatePath("/", "layout");
    redirect(safeRedirectPath(next, ROUTES.profile));
  }
  return {
    status: "success",
    message: `Мы отправили письмо на ${parsed.data.email}. Перейдите по ссылке из письма, чтобы подтвердить аккаунт.`,
    values,
  };
}

export async function signInWithGoogleAction(formData: FormData): Promise<void> {
  if (!publicEnv().NEXT_PUBLIC_AUTH_GOOGLE_ENABLED) {
    redirect(`${ROUTES.login}?error=callback`);
  }
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: callbackUrl(String(formData.get("next") ?? "")) },
  });
  if (error || !data.url) {
    redirect(`${ROUTES.login}?error=callback`);
  }
  redirect(data.url);
}

export async function requestPasswordResetAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = formValues(formData, ["email"]);
  const parsed = resetRequestSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) {
    return { status: "error", fieldErrors: toFieldErrors(parsed.error), values };
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: callbackUrl(`${ROUTES.profile}/settings#password`),
  });
  if (error?.status === 429) {
    return { status: "error", message: authErrorMessage(error), values };
  }
  // Same answer whether or not the account exists (no account enumeration).
  return {
    status: "success",
    message: "Если аккаунт с таким email существует, мы отправили письмо со ссылкой для смены пароля.",
    values,
  };
}

export async function signOutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect(ROUTES.home);
}
