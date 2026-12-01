import { z } from "zod";

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 72; // bcrypt limit used by Supabase Auth

const email = z.string().trim().toLowerCase().pipe(z.email({ error: "Введите корректный email" })).pipe(z.string().max(254));
const password = z
  .string()
  .min(PASSWORD_MIN, { error: `Минимум ${PASSWORD_MIN} символов` })
  .max(PASSWORD_MAX, { error: `Максимум ${PASSWORD_MAX} символа` });
export const usernameSchema = z
  .string()
  .trim()
  .min(2, { error: "Имя должно быть не короче 2 символов" })
  .max(40, { error: "Имя должно быть не длиннее 40 символов" })
  .refine((v) => !/[<>]/.test(v), { error: "Недопустимые символы" });

export const signInSchema = z.object({ email, password: z.string().min(1, { error: "Введите пароль" }).max(PASSWORD_MAX) });
export const signUpSchema = z.object({ email, password, username: usernameSchema });
export const resetRequestSchema = z.object({ email });
export const newPasswordSchema = z
  .object({ password, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { error: "Пароли не совпадают", path: ["confirm"] });
export const profileSchema = z.object({ username: usernameSchema });

export type FieldErrors = Partial<Record<string, string>>;

export type FormState = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: FieldErrors;
  /** Echo of non-secret inputs so the form keeps them after a failed submit. */
  values?: Record<string, string>;
};

export const initialFormState: FormState = { status: "idle" };

export function toFieldErrors(error: z.ZodError): FieldErrors {
  const result: FieldErrors = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    result[key] ??= issue.message;
  }
  return result;
}

export function formValues(formData: FormData, keys: string[]): Record<string, string> {
  return Object.fromEntries(keys.map((k) => [k, String(formData.get(k) ?? "")]));
}
