import { defineConfig } from "@playwright/test";

const browserEnvironment = Object.fromEntries(
  Object.entries(process.env).filter(([key]) => key !== "BABELSEEKER_BETA_PASSWORD"),
);

export default defineConfig({
  testDir: ".",
  testMatch: "mobile-game.e2e.spec.ts",
  outputDir: "/tmp/babelseeker-mobile-playwright-results",
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  timeout: 60_000,
  use: {
    browserName: "chromium",
    locale: "ro-RO",
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    launchOptions: {
      executablePath: process.env.CHROMIUM_PATH || "/repl/tools/bin/chromium",
      args: ["--no-sandbox", "--disable-dev-shm-usage", "--autoplay-policy=no-user-gesture-required"],
      env: browserEnvironment,
    },
  },
});
