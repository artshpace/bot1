import { describe, expect, it } from "vitest";
import { newPasswordSchema, signInSchema, signUpSchema, toFieldErrors } from "@/lib/auth-forms/schemas";
import { GENERIC_AUTH_ERROR, authErrorMessage } from "@/lib/auth-forms/errors";
import { selectProgressToImport, storeToImportItems, guestProgressImportSchema } from "@/lib/progress/import";
import { avatarFileError, avatarObjectPath } from "@/lib/profile/avatar";

describe("auth form schemas", () => {
  it("normalises email and accepts valid sign-up", () => {
    const r = signUpSchema.parse({ email: "  User@Example.COM ", password: "secret123", username: " Анна " });
    expect(r).toEqual({ email: "user@example.com", password: "secret123", username: "Анна" });
  });

  it("reports field errors in Russian", () => {
    const r = signUpSchema.safeParse({ email: "nope", password: "123", username: "a" });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(toFieldErrors(r.error)).toEqual({
        email: "Введите корректный email",
        password: "Минимум 8 символов",
        username: "Имя должно быть не короче 2 символов",
      });
    }
  });

  it("rejects markup in names and over-long passwords", () => {
    expect(signUpSchema.safeParse({ email: "a@b.co", password: "x".repeat(73), username: "ok" }).success).toBe(false);
    expect(signUpSchema.safeParse({ email: "a@b.co", password: "secret123", username: "<b>x</b>" }).success).toBe(false);
  });

  it("requires a password on sign-in but no length rule", () => {
    expect(signInSchema.safeParse({ email: "a@b.co", password: "" }).success).toBe(false);
    expect(signInSchema.safeParse({ email: "a@b.co", password: "short" }).success).toBe(true);
  });

  it("checks password confirmation", () => {
    const r = newPasswordSchema.safeParse({ password: "secret123", confirm: "secret124" });
    expect(r.success).toBe(false);
    if (!r.success) expect(toFieldErrors(r.error)).toEqual({ confirm: "Пароли не совпадают" });
  });
});

describe("authErrorMessage", () => {
  it("maps known codes and rate limits", () => {
    expect(authErrorMessage({ code: "invalid_credentials" })).toBe("Неверный email или пароль.");
    expect(authErrorMessage({ status: 429 })).toMatch(/Слишком много попыток/);
  });
  it("never leaks raw server messages", () => {
    expect(authErrorMessage({ code: "unexpected_failure" })).toBe(GENERIC_AUTH_ERROR);
    expect(authErrorMessage(null)).toBe(GENERIC_AUTH_ERROR);
  });
});

describe("guest progress import", () => {
  const S = "11111111-1111-4111-8111-111111111111";
  const E1 = "22222222-2222-4222-8222-222222222221";
  const E2 = "22222222-2222-4222-8222-222222222222";

  it("converts the local store and validates it", () => {
    const items = storeToImportItems({
      [S]: { episodeId: E1, episodeNumber: 1, positionSeconds: 12.5, completionPercent: 33.4, updatedAt: "2026-12-01T10:00:00.000Z" },
    });
    expect(items).toEqual([{ seriesId: S, episodeId: E1, positionSeconds: 12.5, completionPercent: 33, updatedAt: "2026-12-01T10:00:00.000Z" }]);
    expect(guestProgressImportSchema.safeParse(items).success).toBe(true);
    expect(guestProgressImportSchema.safeParse([{ ...items[0], episodeId: "x" }]).success).toBe(false);
  });

  it("imports only entries newer than the account's", () => {
    const local = [
      { seriesId: S, episodeId: E1, positionSeconds: 5, completionPercent: 10, updatedAt: "2026-12-01T10:00:00Z" },
      { seriesId: S, episodeId: E2, positionSeconds: 5, completionPercent: 10, updatedAt: "2026-12-01T10:00:00Z" },
    ];
    const existing = [{ episode_id: E1, updated_at: "2026-12-01T11:00:00+00:00" }];
    expect(selectProgressToImport(local, existing).map((i) => i.episodeId)).toEqual([E2]);
  });
});

describe("avatar helpers", () => {
  it("validates type and size", () => {
    expect(avatarFileError({ type: "image/png", size: 1000 })).toBeNull();
    expect(avatarFileError({ type: "image/gif", size: 1000 })).toMatch(/JPG/);
    expect(avatarFileError({ type: "image/png", size: 3 * 1024 * 1024 })).toMatch(/2 МБ/);
  });
  it("puts files into the user's folder", () => {
    expect(avatarObjectPath("u1", "image/webp", 42)).toBe("u1/42.webp");
  });
});
