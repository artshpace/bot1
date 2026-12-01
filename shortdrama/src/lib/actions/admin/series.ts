"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAdminContext, FORBIDDEN, type ActionResult } from "@/lib/admin/context";
import { dbErrorMessage, seriesSchema } from "@/lib/admin/schemas";
import { moveInOrder } from "@/lib/admin/order";
import { pathFromPublicUrl } from "@/lib/admin/storage";
import { formValues, toFieldErrors, type FormState } from "@/lib/auth-forms/schemas";
import { publicEnv } from "@/lib/env";

const FORM_KEYS = ["title", "slug", "description", "status"];

function parseSeries(formData: FormData) {
  return seriesSchema.safeParse({
    title: formData.get("title"),
    slug: formData.get("slug"),
    description: formData.get("description"),
    status: formData.get("status"),
    is_published: formData.get("is_published"),
    is_featured: formData.get("is_featured"),
    genreIds: formData.getAll("genreIds").map(String),
  });
}

function revalidateCatalog() {
  revalidatePath("/", "layout");
}

export async function createSeriesAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await getAdminContext();
  if (!ctx) return { status: "error", message: FORBIDDEN.error };
  const values = formValues(formData, FORM_KEYS);
  const parsed = parseSeries(formData);
  if (!parsed.success) return { status: "error", fieldErrors: toFieldErrors(parsed.error), values };

  const { genreIds, ...fields } = parsed.data;
  const { data, error } = await ctx.supabase.from("series").insert(fields).select("id").single();
  if (error || !data) return { status: "error", message: dbErrorMessage(error, "series"), values };

  if (genreIds.length) {
    const { error: genreError } = await ctx.supabase
      .from("series_genres")
      .insert(genreIds.map((genre_id, position) => ({ series_id: data.id, genre_id, position })));
    if (genreError) console.error("series genres insert failed", genreError.code);
  }
  revalidateCatalog();
  redirect(`/admin/series/${data.id}?created=1`);
}

export async function updateSeriesAction(seriesId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await getAdminContext();
  if (!ctx) return { status: "error", message: FORBIDDEN.error };
  const values = formValues(formData, FORM_KEYS);
  const parsed = parseSeries(formData);
  if (!parsed.success) return { status: "error", fieldErrors: toFieldErrors(parsed.error), values };

  const { genreIds, ...fields } = parsed.data;
  const { error } = await ctx.supabase.from("series").update(fields).eq("id", seriesId);
  if (error) return { status: "error", message: dbErrorMessage(error, "series"), values };

  const { error: deleteError } = await ctx.supabase.from("series_genres").delete().eq("series_id", seriesId);
  const { error: insertError } = genreIds.length
    ? await ctx.supabase.from("series_genres").insert(genreIds.map((genre_id, position) => ({ series_id: seriesId, genre_id, position })))
    : { error: null };
  if (deleteError || insertError) {
    return { status: "error", message: "Сериал сохранён, но жанры обновить не удалось.", values };
  }
  revalidateCatalog();
  return { status: "success", message: "Изменения сохранены.", values };
}

export async function setSeriesPosterAction(seriesId: string, posterUrl: string | null): Promise<ActionResult> {
  const ctx = await getAdminContext();
  if (!ctx) return FORBIDDEN;
  const base = publicEnv().NEXT_PUBLIC_SUPABASE_URL;
  const newPath = pathFromPublicUrl(base, "posters", posterUrl);
  if (posterUrl !== null && !newPath?.startsWith(`${seriesId}/`)) return { ok: false, error: "Некорректный файл постера." };

  const { data: current } = await ctx.supabase.from("series").select("poster_url").eq("id", seriesId).maybeSingle();
  const { error } = await ctx.supabase.from("series").update({ poster_url: posterUrl }).eq("id", seriesId);
  if (error) return { ok: false, error: dbErrorMessage(error) };

  const oldPath = pathFromPublicUrl(base, "posters", current?.poster_url ?? null);
  if (oldPath && oldPath !== newPath) await ctx.supabase.storage.from("posters").remove([oldPath]);
  revalidateCatalog();
  return { ok: true };
}

export async function setSeriesPublishedAction(seriesId: string, published: boolean): Promise<ActionResult> {
  const ctx = await getAdminContext();
  if (!ctx) return FORBIDDEN;
  const { error } = await ctx.supabase.from("series").update({ is_published: published }).eq("id", seriesId);
  if (error) return { ok: false, error: dbErrorMessage(error) };
  revalidateCatalog();
  return { ok: true };
}

export async function moveSeriesAction(seriesId: string, direction: "up" | "down"): Promise<ActionResult> {
  const ctx = await getAdminContext();
  if (!ctx) return FORBIDDEN;
  const { data, error } = await ctx.supabase
    .from("series")
    .select("id")
    .order("sort_order")
    .order("created_at", { ascending: false });
  if (error || !data) return { ok: false, error: dbErrorMessage(error) };
  const order = moveInOrder(data.map((r) => r.id), seriesId, direction);
  const { error: rpcError } = await ctx.supabase.rpc("admin_reorder_series", { p_series_ids: order });
  if (rpcError) return { ok: false, error: dbErrorMessage(rpcError) };
  revalidateCatalog();
  return { ok: true };
}

/** Deletes a series with its episodes (DB cascade) and removes its files from Storage. */
export async function deleteSeriesAction(seriesId: string): Promise<ActionResult> {
  const ctx = await getAdminContext();
  if (!ctx) return FORBIDDEN;
  const base = publicEnv().NEXT_PUBLIC_SUPABASE_URL;

  const [{ data: series }, { data: episodes }] = await Promise.all([
    ctx.supabase.from("series").select("poster_url").eq("id", seriesId).maybeSingle(),
    ctx.supabase.from("episodes").select("thumbnail_url, episode_sources(storage_path)").eq("series_id", seriesId),
  ]);

  const { error } = await ctx.supabase.from("series").delete().eq("id", seriesId);
  if (error) return { ok: false, error: dbErrorMessage(error) };

  const posters = [pathFromPublicUrl(base, "posters", series?.poster_url ?? null)].filter((p): p is string => !!p);
  const thumbs = (episodes ?? []).map((e) => pathFromPublicUrl(base, "thumbnails", e.thumbnail_url)).filter((p): p is string => !!p);
  const videos = (episodes ?? []).flatMap((e) => {
    const src = e.episode_sources as { storage_path: string | null } | { storage_path: string | null }[] | null;
    return (Array.isArray(src) ? src : src ? [src] : []).map((s) => s.storage_path).filter((p): p is string => !!p);
  });
  // Best effort: orphaned files do not affect users and can be cleaned in the dashboard.
  await Promise.all([
    posters.length && ctx.supabase.storage.from("posters").remove(posters),
    thumbs.length && ctx.supabase.storage.from("thumbnails").remove(thumbs),
    videos.length && ctx.supabase.storage.from("videos").remove(videos),
  ]);

  revalidateCatalog();
  return { ok: true };
}
