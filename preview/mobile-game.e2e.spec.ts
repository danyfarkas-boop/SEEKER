import { spawn, type ChildProcess } from "node:child_process";
import { createServer } from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import { expect, test, type Page } from "@playwright/test";

const betaPassword = process.env.BABELSEEKER_BETA_PASSWORD;
let appProcess: ChildProcess | undefined;
let appUrl: string;

function makeSilentWave(): Buffer {
  const sampleRate = 8_000;
  const samples = Buffer.alloc(sampleRate * 2);
  const wave = Buffer.alloc(44 + samples.length);
  wave.write("RIFF", 0);
  wave.writeUInt32LE(36 + samples.length, 4);
  wave.write("WAVEfmt ", 8);
  wave.writeUInt32LE(16, 16);
  wave.writeUInt16LE(1, 20);
  wave.writeUInt16LE(1, 22);
  wave.writeUInt32LE(sampleRate, 24);
  wave.writeUInt32LE(sampleRate * 2, 28);
  wave.writeUInt16LE(2, 32);
  wave.writeUInt16LE(16, 34);
  wave.write("data", 36);
  wave.writeUInt32LE(samples.length, 40);
  samples.copy(wave, 44);
  return wave;
}

async function getAvailablePort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Could not allocate a test port.");
  const port = address.port;
  await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  return port;
}

async function waitForApp(): Promise<void> {
  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline) {
    if (appProcess?.exitCode !== null && appProcess?.exitCode !== undefined) {
      throw new Error("The beta app stopped before becoming ready.");
    }
    try {
      const response = await fetch(`${appUrl}/healthz`);
      if (response.ok) return;
    } catch {
      // The local test server may need a moment to bind its allocated port.
    }
    await delay(200);
  }
  throw new Error("The beta app did not become ready within 20 seconds.");
}

async function stopApp(): Promise<void> {
  if (!appProcess?.pid || appProcess.exitCode !== null) return;
  const child = appProcess;
  await new Promise<void>((resolve) => {
    const forceKill = setTimeout(() => {
      try {
        if (child.pid) process.kill(-child.pid, "SIGKILL");
      } catch {
        // The process may already have exited.
      }
      resolve();
    }, 3_000);
    child.once("exit", () => {
      clearTimeout(forceKill);
      resolve();
    });
    try {
      if (child.pid) process.kill(-child.pid, "SIGTERM");
    } catch {
      clearTimeout(forceKill);
      resolve();
    }
  });
}

test.beforeAll(async () => {
  if (!betaPassword || betaPassword.length < 12) {
    throw new Error("Set BABELSEEKER_BETA_PASSWORD (12+ characters) in the test environment.");
  }

  const port = await getAvailablePort();

function monitorBrowserFailures(page: Page) {
  const browserErrors: string[] = [];
  const scriptLoadErrors: string[] = [];
  const failedResponses: string[] = [];
  const redactPassword = (message: string) =>
    betaPassword ? message.split(betaPassword).join("[redacted]") : message;

  page.on("console", (message) => {
    if (message.type() === "error") browserErrors.push(redactPassword(message.text()));
  });
  page.on("pageerror", (error) => browserErrors.push(redactPassword(error.message)));
  page.on("response", (response) => {
    if (response.status() >= 400) {
      failedResponses.push(`${response.status()} ${response.url()}`);
    }
    if (response.request().resourceType() === "script" && response.status() >= 400) {
      scriptLoadErrors.push(`${response.status()} ${response.url()}`);
    }
  });
  page.on("requestfailed", (request) => {
    if (request.resourceType() === "script") {
      scriptLoadErrors.push(`${request.failure()?.errorText || "failed"} ${request.url()}`);
    }
  });

  return () => {
    expect(browserErrors, `Failed HTTP responses: ${failedResponses.join("; ")}`).toEqual([]);
    expect(scriptLoadErrors).toEqual([]);
  };
}
  appUrl = `http://127.0.0.1:${port}`;
  appProcess = spawn("pnpm", ["exec", "tsx", "server.ts"], {
    cwd: process.cwd(),
    detached: true,
    stdio: "ignore",
    env: {
      ...process.env,
      PORT: String(port),
      NODE_ENV: "production",
      BASE_PATH: "/",
      BABELSEEKER_PREVIEW: "1",
      BABELSEEKER_BETA: "1",
      BABELSEEKER_BETA_PASSWORD: betaPassword,
      GEOBABELSEEKER_API_KEY: "isolated-mobile-test-key",
      BABELSEEKER_MEDIA_DIR: "/tmp/babelseeker-mobile-e2e-audio",
    },
  });
  await waitForApp();
});

test.afterAll(stopApp);

test("wrong beta password stays on the gate and leaves game APIs protected", async ({ page }) => {
  await page.goto(appUrl);
  await expect(page.getByRole("heading", { name: /BabelSeeker.*Beta/ })).toBeVisible();
  await expect(page.locator("#password")).toBeVisible();

  expect(unauthenticatedApi.status()).toBe(401);

  await page.locator("#password").fill("incorrect-browser-test-password");
  await page.getByRole("button", { name: "Intră în joc / Enter game" }).click();

  await expect(page.getByRole("alert")).toContainText(/Parolă incorectă/);
  await expect(page.getByRole("heading", { name: /BabelSeeker.*Beta/ })).toBeVisible();
  await expect(page.locator("#password")).toBeVisible();
  expect((await page.request.get(`${appUrl}/api/rooms`)).status()).toBe(401);
});

test("valid beta session survives reload and logout returns the game and APIs to the gate", async ({ page }) => {
  await page.goto(appUrl);
  await expect(page.locator("#password")).toBeVisible();
  await page.locator("#password").fill(betaPassword!);
  await page.getByRole("button", { name: "Intră în joc / Enter game" }).click();

  await expect(page.getByRole("combobox").first()).toBeVisible();
  expect((await page.request.get(`${appUrl}/api/rooms`)).ok()).toBe(true);

  await page.reload();
  await expect(page.getByRole("combobox").first()).toBeVisible();
  expect((await page.request.get(`${appUrl}/api/rooms`)).ok()).toBe(true);

  await page.request.post(`${appUrl}/beta/logout`);
  await page.goto(appUrl);
  await expect(page.getByRole("heading", { name: /BabelSeeker.*Beta/ })).toBeVisible();
  await expect(page.locator("#password")).toBeVisible();
  expect((await page.request.get(`${appUrl}/api/rooms`)).status()).toBe(401);
});

test("beta login plays and completes a free-map round on a phone viewport", async ({ page }) => {
  const placePin = page.getByRole("button", { name: /marcaj.*hartă/i });
  const confirmPin = page.getByRole("button", { name: /Confirmă marcajul #1/i });

  expect(await page.evaluate(() => window.matchMedia("(orientation: landscape)").matches)).toBe(true);
  await expect(map).toBeVisible();
  await expect(page.getByRole("button", { name: /marcaj.*hartă/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /Confirmă marcajul #1/i })).toBeVisible();
  await placeAndConfirmPin(page);

  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
  assertNoBrowserFailures();
});

  const map = await startAuthenticatedRound(page, viewport);

  const viewport = { width: 740, height: 360 };

async function placeAndConfirmPin(page: Page) {
  const placePin = page.getByRole("button", { name: /marcaj.*hartă/i });
  await expect(placePin).toBeVisible({ timeout: 20_000 });
  await placePin.click();

  const confirmPin = page.getByRole("button", { name: /Confirmă marcajul #1/i });
  await expect(confirmPin).toBeEnabled();
  await confirmPin.click();

  await expect(page.getByRole("button", { name: "Runda Următoare" })).toBeVisible();
  await expect(page.getByText("#1✓", { exact: true })).toBeVisible();
}

async function stubOptionalDependencies(page: Page) {
  // Keep the UI flow independent of live map-tile availability.
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.startsWith("/audio/") || url.pathname === "/api/tts-stream") {
      await route.fulfill({ status: 200, contentType: "audio/wav", body: makeSilentWave() });
      return;
    }
    if (url.pathname.endsWith("/api/gemini/hint")) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ hint: "Indiciu de test." }),
      });
      return;
    }
    if (url.pathname.startsWith("/src/assets/images/")) {
      await route.fulfill({
        status: 200,
        contentType: "image/png",
        body: Buffer.from(
          "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
          "base64",
        ),
      });
      return;
    }
    if (
      (url.hostname.endsWith(".google.com") && url.pathname.startsWith("/vt/")) ||
      url.hostname === "tile.openstreetmap.org"
    ) {
      await route.fulfill({ status: 204, body: "" });
      return;
    }
    await route.continue();
  });
}

  const assertNoBrowserFailures = monitorBrowserFailures(page);

async function startAuthenticatedRound(page: Page, viewport: { width: number; height: number }) {
  await page.setViewportSize(viewport);
  await stubOptionalDependencies(page);
  await page.goto(appUrl);
  await expect(page.getByRole("heading", { name: /BabelSeeker.*Beta/ })).toBeVisible();
  await expect(page.locator("#password")).toBeVisible();

  const unauthenticatedApi = await page.request.get(`${appUrl}/api/rooms`);
  expect(unauthenticatedApi.status()).toBe(401);

  await page.locator("#password").fill(betaPassword!);
  await page.getByRole("button", { name: "Intră în joc / Enter game" }).click();
  await expect(page.getByRole("combobox").first()).toBeVisible();
  const authenticatedApi = await page.request.get(`${appUrl}/api/rooms`);
  expect(authenticatedApi.ok()).toBe(true);

  await page.getByRole("button", { name: "Intră în Joc" }).click();
  await page.getByRole("button", { name: /Start Joc/ }).click();
  await expect(page.locator(".leaflet-container")).toBeVisible();

  return page.locator(".leaflet-container").first();
}
