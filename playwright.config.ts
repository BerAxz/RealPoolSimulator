import { defineConfig } from "@playwright/test";
const baseURL = "http://127.0.0.1:4173";
export default defineConfig({
  testDir: "tests/e2e",
  // Two scenes drawn in software do not fit in the two cores of a CI runner.
  workers: process.env.CI ? 1 : 2,
  // Runners without a GPU draw in software. The checks themselves do not change.
  timeout: 120000,
  expect: { timeout: 15000 },
  use: { baseURL },
  webServer: [
    {
      command: "node tests/online.mjs",
      url: "http://127.0.0.1:3000/health/ready",
    },
    {
      command:
        "npm exec -- vite preview apps/web --host 127.0.0.1 --port 4173 --strictPort",
      url: baseURL,
    },
  ],
});
