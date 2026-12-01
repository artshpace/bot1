import { z } from "zod";
import { SLUG_RE } from "./slug";

const checkbox = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());
const optionalText = (max: number) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : typeof v === "string" ? v.trim() : v), z.string().max(max).nullable());
const slug = z.string().trim().toLowerCase().max(80).regex(SLUG_RE, { error: "Только латиница, цифры и дефисы" });
const httpsUrl = z.url({ protocol: /^https$/, error: "Нужна ссылка https://" }).max(2000);

export const seriesSchema = z.object({
  title: z.string().trim().min(1, { error: "Введите название" }).max(200),
  slug,
  description: optionalText(5000),
  status: z.enum(["ongoing", "completed"]),
  is_published: checkbox,
  is_featured: checkbox,
  genreIds: z.array(z.uuid()).max(5, { error: "Не больше 5 жанров" }),
});

export const episodeSchema = z
  .object({
    episode_number: z.coerce.number().int().min(1, { error: "Номер от 1" }).max(10_000),
    title: optionalText(200),
    description: optionalText(2000),
    duration_seconds: z.coerce.number().int().min(0).max(3600, { error: "Не больше 60 минут" }),
    access_type: z.enum(["free", "locked", "subscription", "coins"]),
    price: z.coerce.number().int().min(0).max(1_000_000),
    is_published: checkbox,
  })
  .refine((v) => v.access_type !== "coins" || v.price > 0, { error: "Укажите цену в монетах", path: ["price"] });

export const externalSourceSchema = z.object({
  kind: z.enum(["external", "hls"]),
  url: httpsUrl,
});

export const storageSourceSchema = z.object({
  storagePath: z.string().min(3).max(500).regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\/[\w.-]+$/, { error: "Некорректный путь" }),
  mimeType: z.enum(["video/mp4", "video/webm", "video/quicktime"]),
  sizeBytes: z.number().int().min(1),
  durationSeconds: z.number().int().min(0).max(3600).nullable(),
});

export const genreSchema = z.object({
  name: z.string().trim().min(1, { error: "Введите название" }).max(60),
  slug,
});

export const homeSectionSchema = z
  .object({
    title: z.string().trim().min(1, { error: "Введите заголовок" }).max(80),
    kind: z.enum(["popular", "new", "most_viewed", "recommended", "featured", "continue_watching", "genre"]),
    genre_id: z.preprocess((v) => (v === "" ? null : v), z.uuid().nullable()),
    item_limit: z.coerce.number().int().min(1).max(50),
  })
  .refine((v) => (v.kind === "genre") === (v.genre_id !== null), { error: "Выберите жанр для подборки по жанру", path: ["genre_id"] });

/** Postgres error codes → admin-facing messages. */
export function dbErrorMessage(error: { code?: string; message?: string } | null, context: "series" | "episode" | "genre" | "generic" = "generic"): string {
  switch (error?.code) {
    case "23505":
      return context === "series"
        ? "Сериал с таким адресом (slug) уже есть."
        : context === "episode"
          ? "Серия с таким номером уже есть."
          : context === "genre"
            ? "Жанр с таким названием или адресом уже есть."
            : "Такая запись уже существует.";
    case "23514":
    case "22P02":
      return "Проверьте корректность полей.";
    case "42501":
      return "Недостаточно прав.";
    default:
      return "Не удалось сохранить изменения. Попробуйте ещё раз.";
  }
}
