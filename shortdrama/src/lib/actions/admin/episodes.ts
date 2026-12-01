"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getAdminContext, FORBIDDEN, type ActionResult } from "@/lib/admin/context";
import { dbErrorMessage, episodeSchema, externalSourceSchema, storageSourceSchema } from "@/lib/admin/schemas";
import { moveInOrder } from "@/lib/admin/order";
import { pathFromPublicUrl } from "@/lib/admin/storage";
import { formValues, toFieldErrors, type FormState } from "@/lib/auth-forms/schemas";
import { publicEnv } from "@/lib/env";

const FORM_KEYS = ["episode_number", "title", "description", "duration_seconds", "access_type", "price"];

function parseEpisode(formData: FormData) {
  return episodeSchema.safeParse({
    episode_number: formData.get("episode_number"),
    title: formData.get("title"),
    description: formData.get("description"),
    duration_seconds: formData.get("duration_seconds") || 0,
    access_type: formData.get("access_type"),
    price: formData.get("price") || 0,
    is_published: formData.get("is_published"),
  });
}

function revalidateAll() {
  revalidatePath("/", "layout");
}

async function seriesIdOf(ctx: NonNullable<Awaited<ReturnType<typeof getAdminContext>>>, episodeId: string) {
  const { data } = await ctx.supabase.from("episodes").select("series_id").eq("id", episodeId).maybeSingle();
  return data?.series_id ?? null;
}

export async function createEpisodeAction(seriesId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await getAdminContext();
  if (!ctx) return { status: "error", message: FORBIDDEN.error };
  const values = formValues(formData, FORM_KEYS);
  const parsed = parseEpisode(formData);
  if (!parsed.success) return { status: "error", fieldErrors: toFieldErrors(parsed.error), values };

  const { data, error } = await ctx.supabase
    .from("episodes")
    .insert({ ...parsed.data, series_id: seriesId })
    .select("id")
    .single();
  if (error || !data) return { status: "error", message: dbErrorMessage(error, "episode"), values };
  revalidateAll();
  redirect(`/admin/episodes/${data.id}?created=1`);
}

export async function updateEpisodeAction(episodeId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await getAdminContext();
  if (!ctx) return { status: "error", message: FORBIDDEN.error };
  const values = formValues(formData, FORM_KEYS);
  const parsed = parseEpisode(formData);
  if (!parsed.success) return { status: "error", fieldErrors: toFieldErrors(parsed.error), values };

  const { error } = await ctx.supabase.from("episodes").update(parsed.data).eq("id", episodeId);
  if (error) return { status: "error", message: dbErrorMessage(error, "episode"), values };
  revalidateAll();
  return { status: "success", message: "Изменения сохранены.", values };
}

/** Called after the browser uploaded a video to videos/<series>/<episode>/…; replaces the previous file. */
export async function setEpisodeStorageSourceAction(episodeId: string, input: unknown): Promise<ActionResult> {
  const ctx = await getAdminContext();
  if (!ctx) return FORBIDDEN;
  const parsed = storageSourceSchema.safeParse(input);
  const seriesId = await seriesIdOf(ctx, episodeId);
  if (!parsed.success || !seriesId || !parsed.data.storagePath.startsWith(`${seriesId}/${episodeId}/`)) {
    return { ok: false, error: "Некорректные данные видео." };
  }

  const { data: previous } = await ctx.supabase.from("episode_sources").select("storage_path").eq("episode_id", episodeId).maybeSingle();
  const { error } = await ctx.supabase.from("episode_sources").upsert(
    {
      episode_id: episodeId,
      kind: "storage",
      storage_path: parsed.data.storagePath,
      external_url: null,
      mime_type: parsed.data.mimeType,
      size_bytes: parsed.data.sizeBytes,
    },
    { onConflict: "episode_id" },
  );
  if (error) return { ok: false, error: dbErrorMessage(error) };

  if (parsed.data.durationSeconds !== null) {
    await ctx.supabase.from("episodes").update({ duration_seconds: parsed.data.durationSeconds }).eq("id", episodeId);
  }
  if (previous?.storage_path && previous.storage_path !== parsed.data.storagePath) {
    await ctx.supabase.storage.from("videos").remove([previous.storage_path]);
  }
  revalidateAll();
  return { ok: true };
}

export async function setEpisodeExternalSourceAction(episodeId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await getAdminContext();
  if (!ctx) return { status: "error", message: FORBIDDEN.error };
  const values = formValues(formData, ["kind", "url"]);
  const parsed = externalSourceSchema.safeParse({ kind: formData.get("kind"), url: formData.get("url") });
  if (!parsed.success) return { status: "error", fieldErrors: toFieldErrors(parsed.error), values };

  const { data: previous } = await ctx.supabase.from("episode_sources").select("storage_path").eq("episode_id", episodeId).maybeSingle();
  const { error } = await ctx.supabase.from("episode_sources").upsert(
    {
      episode_id: episodeId,
      kind: parsed.data.kind,
      external_url: parsed.data.url,
      storage_path: null,
      mime_type: parsed.data.kind === "hls" ? "application/vnd.apple.mpegurl" : null,
      size_bytes: null,
    },
    { onConflict: "episode_id" },
  );
  if (error) return { status: "error", message: dbErrorMessage(error), values };
  if (previous?.storage_path) await ctx.supabase.storage.from("videos").remove([previous.storage_path]);
  revalidateAll();
  return { status: "success", message: "Источник видео сохранён.", values };
}

export async function removeEpisodeSourceAction(episodeId: string): Promise<ActionResult> {
  const ctx = await getAdminContext();
  if (!ctx) return FORBIDDEN;
  const { data: previous } = await ctx.supabase.from("episode_sources").select("storage_path").eq("episode_id", episodeId).maybeSingle();
  const { error } = await ctx.supabase.from("episode_sources").delete().eq("episode_id", episodeId);
  if (error) return { ok: false, error: dbErrorMessage(error) };
  if (previous?.storage_path) await ctx.supabase.storage.from("videos").remove([previous.storage_path]);
  revalidateAll();
  return { ok: true };
}

export async function setEpisodeThumbnailAction(episodeId: string, url: string | null): Promise<ActionResult> {
  const ctx = await getAdminContext();
  if (!ctx) return FORBIDDEN;
  const base = publicEnv().NEXT_PUBLIC_SUPABASE_URL;
  const newPath = pathFromPublicUrl(base, "thumbnails", url);
  if (url !== null && !newPath?.startsWith(`${episodeId}/`)) return { ok: false, error: "Некорректный файл миниатюры." };

  const { data: current } = await ctx.supabase.from("episodes").select("thumbnail_url").eq("id", episodeId).maybeSingle();
  const { error } = await ctx.supabase.from("episodes").update({ thumbnail_url: url }).eq("id", episodeId);
  if (error) return { ok: false, error: dbErrorMessage(error) };
  const oldPath = pathFromPublicUrl(base, "thumbnails", current?.thumbnail_url ?? null);
  if (oldPath && oldPath !== newPath) await ctx.supabase.storage.from("thumbnails").remove([oldPath]);
  revalidateAll();
  return { ok: true };
}

export async function setEpisodePublishedAction(episodeId: string, published: boolean): Promise<ActionResult> {
  const ctx = await getAdminContext();
  if (!ctx) return FORBIDDEN;
  const { error } = await ctx.supabase.from("episodes").update({ is_published: published }).eq("id", episodeId);
  if (error) return { ok: false, error: dbErrorMessage(error) };
  revalidateAll();
  return { ok: true };
}

async function orderedEpisodeIds(ctx: NonNullable<Awaited<ReturnType<typeof getAdminContext>>>, seriesId: string) {
  const { data, error } = await ctx.supabase.from("episodes").select("id").eq("series_id", seriesId).order("episode_number");
  return error || !data ? null : data.map((e) => e.id);
}

export async function moveEpisodeAction(episodeId: string, direction: "up" | "down"): Promise<ActionResult> {
  const ctx = await getAdminContext();
  if (!ctx) return FORBIDDEN;
  const seriesId = await seriesIdOf(ctx, episodeId);
  const ids = seriesId ? await orderedEpisodeIds(ctx, seriesId) : null;
  if (!seriesId || !ids) return { ok: false, error: "Серия не найдена." };
  const { error } = await ctx.supabase.rpc("admin_reorder_episodes", {
    p_series_id: seriesId,
    p_episode_ids: moveInOrder(ids, episodeId, direction),
  });
  if (error) return { ok: false, error: dbErrorMessage(error) };
  revalidateAll();
  return { ok: true };
}

/** Deletes an episode with its files and renumbers the remaining ones 1..n. */
export async function deleteEpisodeAction(episodeId: string): Promise<ActionResult> {
  const ctx = await getAdminContext();
  if (!ctx) return FORBIDDEN;
  const base = publicEnv().NEXT_PUBLIC_SUPABASE_URL;
  const [{ data: episode }, { data: source }] = await Promise.all([
    ctx.supabase.from("episodes").select("series_id, thumbnail_url").eq("id", episodeId).maybeSingle(),
    ctx.supabase.from("episode_sources").select("storage_path").eq("episode_id", episodeId).maybeSingle(),
  ]);
  if (!episode) return { ok: false, error: "Серия не найдена." };

  const { error } = await ctx.supabase.from("episodes").delete().eq("id", episodeId);
  if (error) return { ok: false, error: dbErrorMessage(error) };

  const thumb = pathFromPublicUrl(base, "thumbnails", episode.thumbnail_url);
  await Promise.all([
    source?.storage_path && ctx.supabase.storage.from("videos").remove([source.storage_path]),
    thumb && ctx.supabase.storage.from("thumbnails").remove([thumb]),
  ]);

  const remaining = await orderedEpisodeIds(ctx, episode.series_id);
  if (remaining?.length) {
    await ctx.supabase.rpc("admin_reorder_episodes", { p_series_id: episode.series_id, p_episode_ids: remaining });
  }
  revalidateAll();
  return { ok: true };
}
