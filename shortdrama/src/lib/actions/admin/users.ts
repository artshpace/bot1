"use server";

import { revalidatePath } from "next/cache";
import { getAdminContext, FORBIDDEN, type ActionResult } from "@/lib/admin/context";
import { createAdminClient } from "@/lib/supabase/admin";
import { dbErrorMessage } from "@/lib/admin/schemas";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Supabase Auth ban duration used for blocked accounts (~100 years).
const BAN_DURATION = "876000h";

/**
 * Blocks/unblocks a user: profile flag via RPC (checks admin role in the DB),
 * then an Auth ban so existing sessions cannot be refreshed.
 */
export async function setUserBlockedAction(userId: string, blocked: boolean): Promise<ActionResult> {
  const ctx = await getAdminContext();
  if (!ctx) return FORBIDDEN;
  if (!UUID.test(userId)) return { ok: false, error: "Некорректный пользователь." };
  if (userId === ctx.user.id) return { ok: false, error: "Нельзя заблокировать себя." };

  const { error } = await ctx.supabase.rpc("admin_set_user_blocked", { p_user_id: userId, p_blocked: blocked });
  if (error) return { ok: false, error: dbErrorMessage(error) };

  const { error: banError } = await createAdminClient().auth.admin.updateUserById(userId, {
    ban_duration: blocked ? BAN_DURATION : "none",
  });
  if (banError) {
    console.error("auth ban update failed", banError.message);
    return { ok: false, error: "Флаг блокировки сохранён, но сессии пользователя не сброшены. Повторите попытку." };
  }
  revalidatePath("/admin/users");
  return { ok: true };
}

export async function setUserRoleAction(userId: string, role: "user" | "admin"): Promise<ActionResult> {
  const ctx = await getAdminContext();
  if (!ctx) return FORBIDDEN;
  if (!UUID.test(userId) || (role !== "user" && role !== "admin")) return { ok: false, error: "Некорректные данные." };
  if (userId === ctx.user.id && role !== "admin") return { ok: false, error: "Нельзя снять роль с себя." };
  const { error } = await ctx.supabase.rpc("admin_set_user_role", { p_user_id: userId, p_role: role });
  if (error) return { ok: false, error: dbErrorMessage(error) };
  revalidatePath("/admin/users");
  return { ok: true };
}
