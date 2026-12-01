import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ChevronLeft } from "lucide-react";
import { AvatarForm, PasswordForm, ProfileNameForm } from "@/components/profile/settings-forms";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Настройки аккаунта" };

export default async function SettingsPage() {
  await connection();
  const user = await requireUser("/profile/settings");
  const name = user.profile?.username ?? "";

  return (
    <div className="mx-auto max-w-md px-4 pt-4">
      <Link href="/profile" className="-ml-1 inline-flex items-center gap-1 text-sm text-muted hover:text-foreground">
        <ChevronLeft className="size-4" aria-hidden /> Профиль
      </Link>
      <h1 className="mt-2 text-2xl font-bold">Настройки аккаунта</h1>

      <section className="mt-6 space-y-3" aria-labelledby="avatar-heading">
        <h2 id="avatar-heading" className="font-semibold">
          Аватар
        </h2>
        <AvatarForm userId={user.id} avatarUrl={user.profile?.avatar_url ?? null} name={name || (user.email ?? "")} />
      </section>

      <section className="mt-8 space-y-3" aria-labelledby="name-heading">
        <h2 id="name-heading" className="font-semibold">
          Профиль
        </h2>
        <p className="text-sm text-muted">Email: {user.email}</p>
        <ProfileNameForm username={name} />
      </section>

      <section id="password" className="mt-8 scroll-mt-20 space-y-3" aria-labelledby="password-heading">
        <h2 id="password-heading" className="font-semibold">
          Пароль
        </h2>
        <PasswordForm />
      </section>

      <div className="mt-10">
        <SignOutButton />
      </div>
    </div>
  );
}
