import "server-only";
import { getCurrentUser, type CurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type AdminContext = { user: CurrentUser; supabase: Awaited<ReturnType<typeof createClient>> };

/**
 * Server-side role check for admin actions. Returns null for non-admins.
 * Writes still go through the admin's own JWT, so RLS remains the final guard.
 */
export async function getAdminContext(): Promise<AdminContext | null> {
  const user = await getCurrentUser();
  if (!user || user.profile?.role !== "admin" || user.profile.is_blocked) return null;
  return { user, supabase: await createClient() };
}

export const FORBIDDEN = { ok: false as const, error: "Недостаточно прав." };

export type ActionResult = { ok: true } | { ok: false; error: string };
