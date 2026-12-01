import { defineConfig, devices } from "@playwright/test";

const MOCK_PORT = 54399;
const APP_PORT = 3200;

/**
 * UI/behaviour tests against a mocked Supabase API (see mock-supabase.mjs).
 * Prepare media once: scripts/demo/generate-media.sh tests/e2e/.media 4 5
 */
export default defineConfig({
  testDir: ".",
  timeout: 45_000,
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  use: {
    baseURL: `http://localhost:${APP_PORT}`,
    trace: "off",
    launchOptions: { args: ["--autoplay-policy=no-user-gesture-required"] },
  },
  projects: [{ name: "mobile", use: { ...devices["Pixel 7"] } }],
  webServer: [
    {
      command: `node mock-supabase.mjs`,
      url: `http://127.0.0.1:${MOCK_PORT}/__calls`,
      reuseExistingServer: false,
      env: { MOCK_SUPABASE_PORT: String(MOCK_PORT) },
    },
    {
      // Production build in a separate dist dir: no dev overlay, real runtime behaviour.
      command: `npx next build && npx next start -p ${APP_PORT}`,
      cwd: "../..",
      url: `http://localhost:${APP_PORT}/api/health`,
      timeout: 300_000,
      reuseExistingServer: false,
      env: {
        NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${MOCK_PORT}`,
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_e2e_e2e_e2e_e2e_e2e",
        SUPABASE_SECRET_KEY: "sb_secret_e2e_e2e_e2e_e2e_e2e_e2e_e2e",
        NEXT_DIST_DIR: ".next-e2e",
      },
    },
  ],
});
