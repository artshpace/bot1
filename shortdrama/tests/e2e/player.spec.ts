import { expect, test, type Page } from "@playwright/test";

const EP = (n: number) => `33333333-3333-4333-8333-00000000000${n}`;
const MOCK = "http://127.0.0.1:54399";

async function videoState(page: Page) {
  return page.getByTestId("video").evaluate((v: HTMLVideoElement) => ({
    time: v.currentTime,
    duration: v.duration,
    paused: v.paused,
    src: v.currentSrc,
    // currentSrc keeps its last value after a reset; the attribute and networkState do not.
    attached: v.getAttribute("src") !== null && v.networkState !== HTMLMediaElement.NETWORK_EMPTY,
  }));
}

async function waitForPlayback(page: Page) {
  await expect.poll(async () => (await videoState(page)).time, { timeout: 15_000 }).toBeGreaterThan(0.3);
}

async function skipToEnd(page: Page) {
  await page.getByTestId("video").evaluate((v: HTMLVideoElement) => {
    v.currentTime = Math.max(0, v.duration - 0.2);
    return v.play();
  });
}

test.beforeEach(async ({ request }) => {
  await request.get(`${MOCK}/__reset`);
});

test("series page → watch starts episode 1 and records a view", async ({ page, request }) => {
  await page.goto("/series/bride");
  await page.getByRole("link", { name: "Смотреть" }).click();
  await expect(page).toHaveURL(`/watch/${EP(1)}`);
  await expect(page.getByTestId("episode-label")).toHaveText(/Серия 1 из 5/);
  await waitForPlayback(page);
  expect((await videoState(page)).src).toContain("/storage/v1/object/sign/videos/1-1.mp4?token=");
  await expect.poll(async () => (await (await request.get(`${MOCK}/__calls`)).json()).record_episode_view).toBe(1);
});

test("next episode starts automatically after a 3-second countdown", async ({ page, request }) => {
  await page.goto(`/watch/${EP(1)}`);
  await waitForPlayback(page);
  await skipToEnd(page);
  await expect(page.getByTestId("countdown")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Серия 2: Встреча" })).toBeVisible();
  await expect(page).toHaveURL(`/watch/${EP(2)}`, { timeout: 6_000 });
  await expect(page.getByTestId("episode-label")).toHaveText(/Серия 2 из 5/);
  await waitForPlayback(page);
  expect((await videoState(page)).src).toContain("1-2.mp4");
  const calls = await (await request.get(`${MOCK}/__calls`)).json();
  expect(calls.complete_episode_view).toBe(1);
});

test("countdown can be cancelled", async ({ page }) => {
  await page.goto(`/watch/${EP(1)}`);
  await waitForPlayback(page);
  await skipToEnd(page);
  await page.getByRole("button", { name: "Отмена" }).click();
  await page.waitForTimeout(3_500);
  await expect(page).toHaveURL(`/watch/${EP(1)}`);
  await expect(page.getByRole("button", { name: "Смотреть сейчас" })).toBeVisible();
  await page.getByRole("button", { name: /Пересмотреть серию/ }).click();
  await waitForPlayback(page);
});

test("a locked next episode shows the lock screen instead of playing", async ({ page }) => {
  await page.goto(`/watch/${EP(3)}`);
  await waitForPlayback(page);
  await skipToEnd(page);
  await expect(page).toHaveURL(`/watch/${EP(4)}`);
  await expect(page.getByRole("heading", { name: "Серия 4 доступна после входа" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Войти" })).toHaveAttribute("href", `/login?next=%2Fwatch%2F${EP(4)}`);
  expect((await videoState(page)).attached).toBe(false);
});

test("opening a locked episode directly never exposes a video URL", async ({ page }) => {
  await page.goto(`/watch/${EP(5)}`);
  await expect(page.getByRole("heading", { name: "Серия 5 доступна после входа" })).toBeVisible();
  expect(await videoState(page)).toMatchObject({ src: "", attached: false });
  const res = await page.request.get(`/api/episodes/${EP(5)}/source`);
  expect(res.status()).toBe(401);
  expect(await res.json()).toEqual({ status: "login_required" });
});

test("tap pauses and resumes; controls switch episodes", async ({ page }) => {
  await page.goto(`/watch/${EP(2)}`);
  await waitForPlayback(page);
  await page.getByTestId("tap-surface").click();
  await expect.poll(async () => (await videoState(page)).paused).toBe(true);
  await expect(page.getByRole("button", { name: "Воспроизвести" })).toBeVisible();

  await page.getByRole("button", { name: "Предыдущая серия" }).click();
  await expect(page.getByTestId("episode-label")).toHaveText(/Серия 1 из 5/);
  await waitForPlayback(page);

  await page.getByRole("button", { name: "Серии" }).click();
  await page.getByRole("button", { name: "Серия 3", exact: true }).click();
  await expect(page).toHaveURL(`/watch/${EP(3)}`);
  await waitForPlayback(page);
});

test("guest progress is saved locally and offered on the series page", async ({ page }) => {
  await page.goto(`/watch/${EP(2)}`);
  await expect.poll(async () => (await videoState(page)).time, { timeout: 15_000 }).toBeGreaterThan(1.2);
  // Pause right away (episodes are 4 s long); pausing persists progress.
  await page.getByTestId("video").evaluate((v: HTMLVideoElement) => v.pause());
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("sd:progress:v1") ?? "{}"));
  expect(Object.values(stored)).toEqual([expect.objectContaining({ episodeId: EP(2), episodeNumber: 2 })]);

  await page.goto("/series/bride");
  await expect(page.getByRole("link", { name: "Продолжить · серия 2" })).toHaveAttribute("href", `/watch/${EP(2)}`);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Продолжить просмотр" })).toBeVisible();
});

test("unknown episode shows not found", async ({ page }) => {
  await page.goto("/watch/33333333-3333-4333-8333-999999999999");
  await expect(page.getByRole("heading", { name: "Страница не найдена" })).toBeVisible();
  await page.goto("/watch/not-a-uuid");
  await expect(page.getByRole("heading", { name: "Страница не найдена" })).toBeVisible();
});
