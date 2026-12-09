import { defineConfig, devices } from "@playwright/test";

const isMobile = process.env.PW_MOBILE === "1";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: "list",
  use: {
    baseURL: process.env.FRONTEND_URL ?? "http://localhost:3000",
    trace: "on-first-retry",
  },
  projects: [
    isMobile
      ? {
          name: "mobile",
          use: { ...devices["Pixel 5"] },
        }
      : {
          name: "desktop",
          use: { ...devices["Desktop Chrome"] },
        },
  ],
});
