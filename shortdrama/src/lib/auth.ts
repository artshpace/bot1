import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { loginUrl } from "@/lib/routes";
import type { Profile } from "@/types/database";

export type CurrentUser = {
  id: string;
  email: string | null;
  profile: Profile | null;
};

/**
 * Data Access Layer entry point: verified user for the current request
 * (deduplicated per render with React cache). Returns null for guests.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) {
    return null;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", claims.sub)
    .maybeSingle();

  return {
    id: claims.sub,
    email: typeof claims.email === "string" ? claims.email : (profile?.email ?? null),
    profile: profile ?? null,
  };
});

export async function requireUser(returnTo: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect(loginUrl(returnTo));
  }
  return user;
}

/** Server-side role check for /admin pages, server actions and route handlers. */
export async function requireAdmin(returnTo = "/admin"): Promise<CurrentUser> {
  const user = await requireUser(returnTo);
  if (user.profile?.role !== "admin" || user.profile.is_blocked) {
    // 404 rather than 403: do not reveal the admin area to non-admins.
    notFound();
  }
  return user;
}
