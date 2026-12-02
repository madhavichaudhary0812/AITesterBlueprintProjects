import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
// Set BASE_URL to test a deployed site (e.g. the Vercel URL) instead of a local build.
const remote = process.env.BASE_URL;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  reporter: [["list"], ["html", { outputFolder: "playwright-report", open: "never" }]],
  // Fixed timezone so reminder times are deterministic (QA rule 10).
  use: { baseURL: remote ?? `http://localhost:${PORT}`, serviceWorkers: "block", timezoneId: "Asia/Kolkata", locale: "en-IN" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: remote
    ? undefined
    : {
        command: `npm run build && npm run start -- -p ${PORT}`,
        url: `http://localhost:${PORT}`,
        timeout: 300_000,
        reuseExistingServer: false,
        env: {
          DATABASE_URL: "",
          AUTH_SECRET: "playwright-only-session-secret",
        },
      },
});
