"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const inputSchema = z.object({ seriesId: z.uuid(), favorite: z.boolean() });

export type FavoriteResult = { ok: true; favorite: boolean } | { ok: false; error: "unauthorized" | "invalid" | "failed" };

/** Adds or removes a series from the current user's favorites (RLS enforces ownership). */
export async function setFavorite(input: { seriesId: string; favorite: boolean }): Promise<FavoriteResult> {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "invalid" };
  }
  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, error: "unauthorized" };
  }

  const supabase = await createClient();
  const { seriesId, favorite } = parsed.data;
  const { error } = favorite
    ? await supabase.from("favorites").upsert({ user_id: user.id, series_id: seriesId }, { onConflict: "user_id,series_id", ignoreDuplicates: true })
    : await supabase.from("favorites").delete().eq("user_id", user.id).eq("series_id", seriesId);

  if (error) {
    console.error("setFavorite failed", error.code);
    return { ok: false, error: "failed" };
  }
  revalidatePath("/favorites");
  return { ok: true, favorite };
}
