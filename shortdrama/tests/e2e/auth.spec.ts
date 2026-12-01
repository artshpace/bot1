import { expect, test, type Page } from "@playwright/test";

const MOCK = "http://127.0.0.1:54399";
const EP2 = "33333333-3333-4333-8333-000000000002";

async function signIn(page: Page, email = "viewer@example.com", password = "correct-password") {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Пароль").fill(password);
  await page.getByRole("button", { name: "Войти" }).click();
}

test.beforeEach(async ({ request }) => {
  await request.get(`${MOCK}/__reset`);
});

test("private pages redirect guests to login and back after sign-in", async ({ page }) => {
  await page.goto("/favorites");
  await expect(page).toHaveURL("/login?next=%2Ffavorites");
  await signIn(page);
  await expect(page).toHaveURL("/favorites");
  await expect(page.getByRole("heading", { name: "Здесь пока пусто" })).toBeVisible();
});

test("sign-in validation and wrong password keep the email", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Войти" }).click();
  await expect(page.getByText("Введите корректный email")).toBeVisible();
  await expect(page.getByText("Введите пароль")).toBeVisible();

  await signIn(page, "viewer@example.com", "wrong-password");
  await expect(page.getByRole("alert").filter({ hasText: "Неверный email или пароль." })).toBeVisible();
  await expect(page.getByLabel("Email")).toHaveValue("viewer@example.com");
});

test("profile shows the account and sign-out ends the session", async ({ page }) => {
  await page.goto("/login");
  await signIn(page);
  await expect(page).toHaveURL("/profile");
  await expect(page.getByRole("heading", { name: "Анна" })).toBeVisible();
  await expect(page.getByText("viewer@example.com")).toBeVisible();
  await expect(page.getByRole("link", { name: "Профиль", exact: true }).first()).toBeVisible();

  await page.getByRole("button", { name: "Выйти" }).click();
  await expect(page).toHaveURL("/");
  await page.goto("/profile");
  await expect(page).toHaveURL("/login?next=%2Fprofile");
});

test("blocked accounts cannot sign in", async ({ page }) => {
  await page.goto("/login");
  await signIn(page, "blocked@example.com");
  await expect(page.getByRole("alert").filter({ hasText: "Аккаунт заблокирован" })).toBeVisible();
  await page.goto("/profile");
  await expect(page).toHaveURL(/\/login/);
});

test("sign-up asks to confirm the email; password reset does not reveal accounts", async ({ page }) => {
  await page.goto("/login?mode=signup");
  await page.getByLabel("Имя").fill("Борис");
  await page.getByLabel("Email").fill("new@example.com");
  await page.getByLabel("Пароль").fill("123");
  await page.getByRole("button", { name: "Создать аккаунт" }).click();
  await expect(page.getByText("Минимум 8 символов")).toBeVisible();
  await page.getByLabel("Пароль").fill("long-enough-1");
  await page.getByRole("button", { name: "Создать аккаунт" }).click();
  await expect(page.getByRole("status")).toContainText("Мы отправили письмо на new@example.com");

  await page.goto("/login?mode=reset");
  await page.getByLabel("Email").fill("nobody@example.com");
  await page.getByRole("button", { name: "Отправить ссылку" }).click();
  await expect(page.getByRole("status")).toContainText("Если аккаунт с таким email существует");
});

test("post-login redirect ignores external targets", async ({ page }) => {
  await page.goto("/login?next=//evil.example");
  await signIn(page);
  await expect(page).toHaveURL("/profile");
});

test("favourites can be added from the series page", async ({ page }) => {
  await page.goto("/login?next=/series/bride");
  await signIn(page);
  await expect(page).toHaveURL("/series/bride");
  await page.getByRole("button", { name: "Добавить в избранное" }).click();
  await expect(page.getByRole("button", { name: "Убрать из избранного" })).toBeVisible();
  await page.goto("/favorites");
  await expect(page.getByRole("heading", { name: "Невеста миллиардера" })).toBeVisible();
});

test("guest progress moves into the account after sign-in", async ({ page }) => {
  await page.goto(`/watch/${EP2}`);
  await expect.poll(() => page.getByTestId("video").evaluate((v: HTMLVideoElement) => v.currentTime), { timeout: 15_000 }).toBeGreaterThan(1.2);
  // Pause right away (episodes are 4 s long); pausing persists progress.
  await page.getByTestId("video").evaluate((v: HTMLVideoElement) => v.pause());
  await expect.poll(() => page.evaluate(() => localStorage.getItem("sd:progress:v1"))).not.toBeNull();

  await page.goto("/login?next=/history");
  await signIn(page);
  await expect(page).toHaveURL("/history");
  await expect.poll(() => page.evaluate(() => localStorage.getItem("sd:progress:v1")), { timeout: 10_000 }).toBeNull();
  await page.reload();
  await expect(page.getByText(/Серия 2 ·/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Невеста миллиардера" }).first()).toBeVisible();
});
