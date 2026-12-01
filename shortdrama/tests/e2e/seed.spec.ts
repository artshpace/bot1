import { execFileSync } from "node:child_process";
import path from "node:path";
import { expect, test } from "@playwright/test";

const MOCK = "http://127.0.0.1:54399";
const ROOT = path.resolve(__dirname, "../..");

function runSeed(...args: string[]) {
  return execFileSync("node", ["scripts/demo/seed-demo.mjs", ...args], {
    cwd: ROOT,
    env: {
      ...process.env,
      NEXT_PUBLIC_SUPABASE_URL: MOCK,
      SUPABASE_SECRET_KEY: "sb_secret_e2e_e2e_e2e_e2e_e2e_e2e_e2e",
      // Reuse the 4-second e2e media (same file layout as the demo media).
      DEMO_MEDIA_DIR: "tests/e2e/.media-demo",
      DEMO_EPISODE_SECONDS: "2",
    },
    encoding: "utf8",
  });
}

test("seed:demo creates 5 published series with 6 episodes and uploaded media; --reset recreates them", async ({ request }) => {
  test.setTimeout(240_000);
  await request.get(`${MOCK}/__reset`);

  runSeed();
  let state = await (await request.get(`${MOCK}/__admin`)).json();
  expect(state.series).toHaveLength(5);
  expect(state.series.every((s: { is_published: boolean; poster_url: string }) => s.is_published && s.poster_url.includes("/storage/v1/object/public/posters/"))).toBe(true);
  expect(state.episodes).toHaveLength(30);
  const firstSeries = state.series.find((s: { slug: string }) => s.slug === "nevesta-milliardera");
  const eps = state.episodes.filter((e: { series_id: string }) => e.series_id === firstSeries.id);
  expect(eps.map((e: { access_type: string }) => e.access_type)).toEqual(["free", "free", "free", "locked", "locked", "locked"]);
  expect(eps.every((e: { duration_seconds: number }) => e.duration_seconds === 2)).toBe(true);
  expect(Object.keys(state.sources)).toHaveLength(30);
  expect(Object.keys(state.uploads).filter((k) => k.startsWith("videos/"))).toHaveLength(30);

  // Idempotent: a second run changes nothing.
  expect(runSeed()).toContain("already exists");
  state = await (await request.get(`${MOCK}/__admin`)).json();
  expect(state.series).toHaveLength(5);

  runSeed("--reset");
  state = await (await request.get(`${MOCK}/__admin`)).json();
  expect(state.series).toHaveLength(5);
  expect(state.episodes).toHaveLength(30);
  expect(Object.keys(state.uploads).filter((k) => k.startsWith("videos/"))).toHaveLength(30);
});
