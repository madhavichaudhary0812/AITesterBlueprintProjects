import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
// Set BASE_URL to test a deployed site (e.g. the Vercel URL) instead of a local build.
const remote = process.env.BASE_URL;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  use: { baseURL: remote ?? `http://localhost:${PORT}`, serviceWorkers: "allow" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: remote
    ? undefined
    : {
        command: `npm run build && npm run start -- -p ${PORT}`,
        url: `http://localhost:${PORT}`,
        timeout: 300_000,
        reuseExistingServer: false,
      },
});
