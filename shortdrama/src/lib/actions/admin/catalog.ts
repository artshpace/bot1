"use server";

import { revalidatePath } from "next/cache";
import { getAdminContext, FORBIDDEN, type ActionResult } from "@/lib/admin/context";
import { dbErrorMessage, genreSchema, homeSectionSchema } from "@/lib/admin/schemas";
import { moveInOrder } from "@/lib/admin/order";
import { formValues, toFieldErrors, type FormState } from "@/lib/auth-forms/schemas";

function revalidateAll() {
  revalidatePath("/", "layout");
}

// ---------------------------------------------------------------- genres
export async function saveGenreAction(genreId: string | null, _prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await getAdminContext();
  if (!ctx) return { status: "error", message: FORBIDDEN.error };
  const values = formValues(formData, ["name", "slug"]);
  const parsed = genreSchema.safeParse({ name: formData.get("name"), slug: formData.get("slug") });
  if (!parsed.success) return { status: "error", fieldErrors: toFieldErrors(parsed.error), values };

  const { error } = genreId
    ? await ctx.supabase.from("genres").update(parsed.data).eq("id", genreId)
    : await ctx.supabase.from("genres").insert({ ...parsed.data, sort_order: 100 });
  if (error) return { status: "error", message: dbErrorMessage(error, "genre"), values };
  revalidateAll();
  return { status: "success", message: genreId ? "Жанр сохранён." : "Жанр добавлен.", values: genreId ? values : {} };
}

export async function deleteGenreAction(genreId: string): Promise<ActionResult> {
  const ctx = await getAdminContext();
  if (!ctx) return FORBIDDEN;
  const { error } = await ctx.supabase.from("genres").delete().eq("id", genreId);
  if (error) return { ok: false, error: dbErrorMessage(error) };
  revalidateAll();
  return { ok: true };
}

export async function moveGenreAction(genreId: string, direction: "up" | "down"): Promise<ActionResult> {
  const ctx = await getAdminContext();
  if (!ctx) return FORBIDDEN;
  const { data, error } = await ctx.supabase.from("genres").select("id").order("sort_order").order("name");
  if (error || !data) return { ok: false, error: dbErrorMessage(error) };
  const order = moveInOrder(data.map((g) => g.id), genreId, direction);
  // Few rows: plain updates are fine.
  const results = await Promise.all(order.map((id, index) => ctx.supabase.from("genres").update({ sort_order: index + 1 }).eq("id", id)));
  if (results.some((r) => r.error)) return { ok: false, error: "Не удалось изменить порядок." };
  revalidateAll();
  return { ok: true };
}

// ---------------------------------------------------------- home sections
export async function createHomeSectionAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await getAdminContext();
  if (!ctx) return { status: "error", message: FORBIDDEN.error };
  const values = formValues(formData, ["title", "kind", "genre_id", "item_limit"]);
  const parsed = homeSectionSchema.safeParse({
    title: formData.get("title"),
    kind: formData.get("kind"),
    genre_id: formData.get("genre_id") ?? "",
    item_limit: formData.get("item_limit") || 12,
  });
  if (!parsed.success) return { status: "error", fieldErrors: toFieldErrors(parsed.error), values };

  const { data: last } = await ctx.supabase.from("home_sections").select("sort_order").order("sort_order", { ascending: false }).limit(1).maybeSingle();
  const { error } = await ctx.supabase.from("home_sections").insert({ ...parsed.data, sort_order: (last?.sort_order ?? 0) + 1 });
  if (error) return { status: "error", message: dbErrorMessage(error), values };
  revalidateAll();
  return { status: "success", message: "Блок добавлен.", values: {} };
}

export async function updateHomeSectionAction(
  sectionId: string,
  patch: { title?: string; item_limit?: number; is_active?: boolean },
): Promise<ActionResult> {
  const ctx = await getAdminContext();
  if (!ctx) return FORBIDDEN;
  const clean: typeof patch = {};
  if (patch.title !== undefined) {
    const title = patch.title.trim();
    if (!title || title.length > 80) return { ok: false, error: "Заголовок от 1 до 80 символов." };
    clean.title = title;
  }
  if (patch.item_limit !== undefined) {
    if (!Number.isInteger(patch.item_limit) || patch.item_limit < 1 || patch.item_limit > 50) return { ok: false, error: "Количество от 1 до 50." };
    clean.item_limit = patch.item_limit;
  }
  if (patch.is_active !== undefined) clean.is_active = Boolean(patch.is_active);

  const { error } = await ctx.supabase.from("home_sections").update(clean).eq("id", sectionId);
  if (error) return { ok: false, error: dbErrorMessage(error) };
  revalidateAll();
  return { ok: true };
}

export async function moveHomeSectionAction(sectionId: string, direction: "up" | "down"): Promise<ActionResult> {
  const ctx = await getAdminContext();
  if (!ctx) return FORBIDDEN;
  const { data, error } = await ctx.supabase.from("home_sections").select("id").order("sort_order").order("created_at");
  if (error || !data) return { ok: false, error: dbErrorMessage(error) };
  const { error: rpcError } = await ctx.supabase.rpc("admin_reorder_home_sections", {
    p_section_ids: moveInOrder(data.map((s) => s.id), sectionId, direction),
  });
  if (rpcError) return { ok: false, error: dbErrorMessage(rpcError) };
  revalidateAll();
  return { ok: true };
}

export async function deleteHomeSectionAction(sectionId: string): Promise<ActionResult> {
  const ctx = await getAdminContext();
  if (!ctx) return FORBIDDEN;
  const { error } = await ctx.supabase.from("home_sections").delete().eq("id", sectionId);
  if (error) return { ok: false, error: dbErrorMessage(error) };
  revalidateAll();
  return { ok: true };
}

export async function addSectionItemAction(sectionId: string, seriesId: string): Promise<ActionResult> {
  const ctx = await getAdminContext();
  if (!ctx) return FORBIDDEN;
  const { data: last } = await ctx.supabase
    .from("home_section_items")
    .select("sort_order")
    .eq("section_id", sectionId)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { error } = await ctx.supabase
    .from("home_section_items")
    .insert({ section_id: sectionId, series_id: seriesId, sort_order: (last?.sort_order ?? 0) + 1 });
  if (error) return { ok: false, error: error.code === "23505" ? "Сериал уже в подборке." : dbErrorMessage(error) };
  revalidateAll();
  return { ok: true };
}

export async function removeSectionItemAction(sectionId: string, seriesId: string): Promise<ActionResult> {
  const ctx = await getAdminContext();
  if (!ctx) return FORBIDDEN;
  const { error } = await ctx.supabase.from("home_section_items").delete().eq("section_id", sectionId).eq("series_id", seriesId);
  if (error) return { ok: false, error: dbErrorMessage(error) };
  revalidateAll();
  return { ok: true };
}
