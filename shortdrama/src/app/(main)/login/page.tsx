import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ResetPasswordForm, SignInForm, SignUpForm } from "@/components/auth/auth-forms";
import { authHref } from "@/lib/auth-forms/links";
import { GoogleButton } from "@/components/auth/google-button";
import { FormMessage } from "@/components/forms/form-message";
import { SetupNotice } from "@/components/setup-notice";
import { getCurrentUser } from "@/lib/auth";
import { CALLBACK_ERRORS } from "@/lib/auth-forms/errors";
import { isSupabaseConfigured, publicEnv } from "@/lib/env";
import { ROUTES, safeRedirectPath } from "@/lib/routes";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Вход" };

type Mode = "signin" | "signup" | "reset";

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  await connection();
  if (!isSupabaseConfigured()) {
    return <SetupNotice />;
  }

  const params = await searchParams;
  const next = safeRedirectPath(first(params.next), ROUTES.profile);
  const modeParam = first(params.mode);
  const mode: Mode = modeParam === "signup" || modeParam === "reset" ? modeParam : "signin";
  const errorMessage = CALLBACK_ERRORS[first(params.error) ?? ""];

  if (await getCurrentUser()) {
    redirect(next);
  }

  const title = mode === "signup" ? "Создать аккаунт" : mode === "reset" ? "Восстановление пароля" : "Вход";

  return (
    <div className="mx-auto w-full max-w-sm px-4 pt-8">
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="mt-1 text-sm text-muted">Синхронизация прогресса, избранное и история на всех устройствах.</p>

      {mode !== "reset" && (
        <div role="tablist" aria-label="Вход или регистрация" className="mt-6 grid grid-cols-2 rounded-full bg-surface p-1">
          {(["signin", "signup"] as const).map((m) => (
            <Link
              key={m}
              role="tab"
              aria-selected={mode === m}
              href={authHref(m, next === ROUTES.profile ? "" : next)}
              replace
              className={cn(
                "rounded-full py-2 text-center text-sm font-medium transition-colors",
                mode === m ? "bg-surface-2 text-foreground" : "text-muted hover:text-foreground",
              )}
            >
              {m === "signin" ? "Вход" : "Регистрация"}
            </Link>
          ))}
        </div>
      )}

      {errorMessage && <FormMessage className="mt-6" state={{ status: "error", message: errorMessage }} />}

      <div className="mt-6">
        {mode === "signin" && <SignInForm next={next} />}
        {mode === "signup" && <SignUpForm next={next} />}
        {mode === "reset" && <ResetPasswordForm next={next} />}
      </div>

      {mode !== "reset" && publicEnv().NEXT_PUBLIC_AUTH_GOOGLE_ENABLED && (
        <>
          <div className="my-6 flex items-center gap-3 text-xs text-muted">
            <span className="h-px flex-1 bg-border" /> или <span className="h-px flex-1 bg-border" />
          </div>
          <GoogleButton next={next} />
        </>
      )}

      <p className="mt-8 text-center text-xs text-muted">Смотреть бесплатные серии можно и без регистрации.</p>
    </div>
  );
}
