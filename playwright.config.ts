import { defineConfig, devices } from "@playwright/test";

// E2E and accessibility tests against a production build (pnpm build first).
// Override the target with PETRI_URL to test the live site.
const PORT = 3200;
const BASE = process.env.PETRI_URL ?? `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  retries: 0,
  reporter: [["list"]],
  use: { baseURL: BASE, trace: "off" },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
    { name: "pixel", use: { ...devices["Pixel 7"] } },
    { name: "iphone", use: { ...devices["iPhone 15"] } },
  ],
  webServer: process.env.PETRI_URL
    ? undefined
    : {
        command: `pnpm start -p ${PORT}`,
        url: BASE,
        reuseExistingServer: true,
        timeout: 60_000,
        // Every browser project calls /api/check from one IP; lift the per-IP limit.
        env: { ...process.env, PETRI_CHECK_PER_IP: "1000" } as Record<
          string,
          string
        >,
      },
});
