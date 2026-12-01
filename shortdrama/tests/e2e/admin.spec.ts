import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

const MOCK = "http://127.0.0.1:54399";
const MEDIA = path.join(__dirname, ".media");

async function signIn(page: Page, email: string, next = "/admin") {
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Пароль").fill("correct-password");
  await page.getByRole("button", { name: "Войти" }).click();
}

async function adminState(page: Page) {
  return (await page.request.get(`${MOCK}/__admin`)).json();
}

test.beforeEach(async ({ request }) => {
  await request.get(`${MOCK}/__reset`);
});

test("admin area is hidden from guests and regular users", async ({ page }) => {
  await page.goto("/admin");
  await expect(page).toHaveURL("/login?next=%2Fadmin");
  await signIn(page, "viewer@example.com");
  await expect(page.getByRole("heading", { name: "Страница не найдена" })).toBeVisible();
  await page.goto("/admin/users");
  await expect(page.getByRole("heading", { name: "Страница не найдена" })).toBeVisible();
});

test("dashboard shows statistics", async ({ page }) => {
  await signIn(page, "admin@example.com");
  await expect(page.getByRole("heading", { name: "Обзор" })).toBeVisible();
  await expect(page.getByText("Пользователи", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("50% от просмотров")).toBeVisible();
  await expect(page.getByRole("link", { name: "Невеста миллиардера · 1" })).toBeVisible();
});

test("admin creates a series, uploads a poster, adds an episode and uploads its video", async ({ page }) => {
  page.on("dialog", (d) => d.accept());
  await signIn(page, "admin@example.com", "/admin/series/new");

  await page.getByLabel("Название").fill("Тайна старого дома");
  await expect(page.getByLabel("Адрес (slug)")).toHaveValue("tayna-starogo-doma");
  await page.getByLabel("Описание сюжета").fill("Описание для теста.");
  await page.getByRole("button", { name: "Мистика" }).click();
  await page.getByRole("button", { name: "Драма" }).click();
  await page.getByText("Опубликован", { exact: true }).click();
  await page.getByRole("button", { name: "Создать сериал" }).click();

  await expect(page.getByText("Сериал создан. Добавьте постер и серии.")).toBeVisible();
  let state = await adminState(page);
  expect(state.series[0]).toMatchObject({ title: "Тайна старого дома", slug: "tayna-starogo-doma", is_published: true, status: "ongoing" });
  expect(state.seriesGenres.map((g: { position: number }) => g.position)).toEqual([0, 1]);
  const seriesId: string = state.series[0].id;

  await page.getByTestId("posters-input").setInputFiles(path.join(MEDIA, "posters", "2.jpg"));
  await expect(page.locator(`img[src*="/storage/v1/object/public/posters/${seriesId}/"]`)).toBeVisible();

  await page.getByRole("link", { name: "Добавить серию" }).click();
  await expect(page.getByLabel("Номер серии")).toHaveValue("1");
  await expect(page.getByLabel("Доступ")).toHaveValue("free");
  await page.getByLabel("Название (необязательно)").fill("Пролог");
  await page.getByRole("button", { name: "Создать серию" }).click();
  await expect(page.getByText("Серия создана. Загрузите видео.")).toBeVisible();

  await page.getByTestId("video-input").setInputFiles(path.join(MEDIA, "videos", "2-1.mp4"));
  await expect(page.getByRole("status").filter({ hasText: "Видео загружено." })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByLabel("Длительность, сек")).toHaveValue("4");

  state = await adminState(page);
  const episode = state.episodes[0];
  expect(episode).toMatchObject({ episode_number: 1, title: "Пролог", access_type: "free", duration_seconds: 4 });
  const source = state.sources[episode.id];
  expect(source.storage_path).toMatch(new RegExp(`^${seriesId}/${episode.id}/\\d+\\.mp4$`));
  expect(state.uploads[`videos/${source.storage_path}`]).toMatchObject({ type: "video/mp4" });
  expect(state.uploads[`videos/${source.storage_path}`].size).toBeGreaterThan(10_000);

  // Coin episodes need a price (server-side validation).
  await page.getByLabel("Доступ").selectOption("coins");
  await page.getByLabel("Цена, монет").fill("0");
  await page.getByRole("button", { name: "Сохранить" }).click();
  await expect(page.getByText("Укажите цену в монетах")).toBeVisible();
});

test("admin blocks a user (profile flag + auth ban)", async ({ page }) => {
  page.on("dialog", (d) => d.accept());
  await signIn(page, "admin@example.com", "/admin/users");
  await expect(page.getByText("Это вы")).toBeVisible();
  const row = page.getByRole("listitem").filter({ hasText: "viewer@example.com" });
  await row.getByRole("button", { name: "Заблокировать" }).click();
  await expect
    .poll(async () => (await adminState(page)).actions)
    .toEqual(
      expect.arrayContaining([
        { rpc: "admin_set_user_blocked", body: { p_user_id: "55555555-5555-4555-8555-000000000001", p_blocked: true } },
        { authAdmin: "55555555-5555-4555-8555-000000000001", body: expect.objectContaining({ ban_duration: "876000h" }) },
      ]),
    );
});
