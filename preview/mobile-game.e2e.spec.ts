import { spawn, type ChildProcess } from "node:child_process";
import { readFile } from "node:fs/promises";
import { createServer } from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { BETA_MESSAGES, betaDirection, type BetaLanguage } from "./beta-messages";

const betaPassword = process.env.BABELSEEKER_BETA_PASSWORD;
const betaBasePath = process.env.BASE_PATH || "/";
let appProcess: ChildProcess | undefined;
let appUrl: string;
const betaUrl = () => `${appUrl}${betaBasePath}`;

function makeSilentWave(durationSeconds = 2): Buffer {
  const sampleRate = 8_000;
  const samples = Buffer.alloc(sampleRate * durationSeconds);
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
      const response = await fetch(`${betaUrl()}healthz`);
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
  appUrl = `http://127.0.0.1:${port}`;
  appProcess = spawn("pnpm", ["exec", "tsx", "server.ts"], {
    cwd: process.cwd(),
    detached: true,
    stdio: "ignore",
    env: {
      ...process.env,
      PORT: String(port),
      NODE_ENV: "production",
      BASE_PATH: betaBasePath,
      BABELSEEKER_PREVIEW: "1",
      BABELSEEKER_BETA: "1",
      BABELSEEKER_BETA_E2E_TEST: "1",
      BABELSEEKER_BETA_LOCKOUT_MS: "3000",
      BABELSEEKER_BETA_PASSWORD: betaPassword,
      GEOBABELSEEKER_API_KEY: "isolated-mobile-test-key",
      BABELSEEKER_MEDIA_DIR: "/tmp/babelseeker-mobile-e2e-audio",
    },
  });
  await waitForApp();
});

test.afterAll(stopApp);

function monitorBrowserFailures(page: Page) {
  const browserErrors: string[] = [];
  const scriptLoadErrors: string[] = [];
  const failedResponses: string[] = [];
  const redactPassword = (message: string) =>
    betaPassword ? message.split(betaPassword).join("[redacted]") : message;
  page.on("console", message => {
    if (message.type() === "error") browserErrors.push(redactPassword(message.text()));
  });
  page.on("pageerror", error => browserErrors.push(redactPassword(error.message)));
  page.on("response", response => {
    if (response.status() >= 400) failedResponses.push(`${response.status()} ${response.url()}`);
    if (response.request().resourceType() === "script" && response.status() >= 400) {
      scriptLoadErrors.push(`${response.status()} ${response.url()}`);
    }
  });
  page.on("requestfailed", request => {
    if (request.resourceType() === "script") {
      scriptLoadErrors.push(`${request.failure()?.errorText || "failed"} ${request.url()}`);
    }
  });
  return () => {
    expect(browserErrors, `Failed HTTP responses: ${failedResponses.join("; ")}`).toEqual([]);
    expect(scriptLoadErrors).toEqual([]);
  };
}

test("wrong beta password stays on the gate and leaves game APIs protected", async ({ page }) => {
  await page.goto(appUrl);
  await expect(page.getByRole("heading", { name: "BabelSeeker" })).toBeVisible();
  await expect(page.locator("#password")).toBeVisible();

  const unauthenticatedApi = await page.request.get(`${appUrl}/api/rooms`);
  expect(unauthenticatedApi.status()).toBe(401);

  await page.locator("#password").fill("incorrect-browser-test-password");
  await page.getByRole("button", { name: "Enter game", exact: true }).click();

  await expect(page.getByRole("alert")).toContainText("Incorrect password.");
  await expect(page.getByRole("heading", { name: "BabelSeeker" })).toBeVisible();
  await expect(page.locator("#password")).toBeVisible();
  expect((await page.request.get(`${appUrl}/api/rooms`)).status()).toBe(401);
});

test("valid beta session survives reload and logout returns the game and APIs to the gate", async ({ page }) => {
  await page.goto(appUrl);
  await expect(page.locator("#password")).toBeVisible();
  await page.locator("#password").fill(betaPassword!);
  await page.getByRole("button", { name: "Enter game", exact: true }).click();

  await expect(page.getByRole("combobox").first()).toBeVisible();
  await expect(page.locator(".beta-zapi-flight")).toHaveCount(0);
  expect((await page.request.get(`${appUrl}/api/rooms`)).ok()).toBe(true);

  await page.reload();
  await expect(page.getByRole("combobox").first()).toBeVisible();
  expect((await page.request.get(`${appUrl}/api/rooms`)).ok()).toBe(true);

  const betaCookie = (await page.context().cookies(appUrl)).find(cookie => cookie.name === "babelseeker_beta");
  expect(betaCookie).toBeDefined();
  const copiedCookie = `${betaCookie!.name}=${betaCookie!.value}`;
  await page.request.post(`${appUrl}/beta/logout`);
  expect((await page.request.get(`${appUrl}/api/rooms`, { headers: { cookie: copiedCookie } })).status()).toBe(401);
  const replayedGame = await page.request.get(appUrl, { headers: { cookie: copiedCookie } });
  expect(replayedGame.status()).toBe(200);
  expect(await replayedGame.text()).toContain('action="/beta/login"');
  await page.goto(appUrl);
  await expect(page.getByRole("heading", { name: "BabelSeeker" })).toBeVisible();
  await expect(page.locator("#password")).toBeVisible();
  expect((await page.request.get(`${appUrl}/api/rooms`)).status()).toBe(401);
});

test("beta access and the chosen language work from a protected subdirectory @subdirectory", async ({ page }) => {
  test.skip(betaBasePath === "/", "Run this integrated check with BASE_PATH=/play/.");

  const baseUrl = betaUrl();
  await stubOptionalDependencies(page);
  const entryResponse = await page.goto(baseUrl);
  expect(entryResponse?.status()).toBe(200);
  await expect(page.getByRole("heading", { name: "BabelSeeker" })).toBeVisible();
  await expect(page.locator('form[method="get"]')).toHaveAttribute("action", "/play/");
  await expect(page.locator('form[method="post"]')).toHaveAttribute("action", "/play/beta/login");
  await expect(page.getByRole("combobox")).toHaveValue("en");

  const builtHtml = await readFile(new URL("../dist/public/index.html", import.meta.url), "utf8");
  const builtAssets = [...builtHtml.matchAll(/(?:src|href)="([^"]+\/assets\/[^"]+)"/g)]
    .map(([, asset]) => asset);
  expect(builtAssets.length).toBeGreaterThan(0);

  for (const resource of [
    ...builtAssets,
    "/play/api/rooms",
    "/play/audio/intro.wav",
    "/play/server.ts",
  ]) {
    expect((await page.request.get(new URL(resource, appUrl).toString())).status(), `${resource} must remain protected`)
      .toBe(401);
  }
  expect((await page.request.get(`${appUrl}/api/rooms`)).status()).toBe(401);

  await page.getByRole("combobox").selectOption("ro");
  await expect(page).toHaveURL(`${baseUrl}?lang=ro`);
  await expect(page.locator("html")).toHaveAttribute("lang", "ro");
  await expect(page.getByRole("combobox")).toHaveValue("ro");
  let cookies = await page.context().cookies(baseUrl);
  let languageCookie = cookies.find(cookie => cookie.name === "babelseeker_beta_language");
  expect(languageCookie?.path).toBe("/play/");
  expect(languageCookie?.value).toBe("ro");
  expect(cookies.some(cookie => cookie.name === "babelseeker_beta")).toBe(false);

  await page.reload();
  await expect(page.getByRole("combobox")).toHaveValue("ro");
  await page.locator("#password").fill("incorrect-subdirectory-browser-password");
  const wrongLogin = await Promise.all([
    page.waitForResponse(response =>
      new URL(response.url()).pathname === "/play/beta/login" &&
      response.request().method() === "POST"),
    page.locator('form[method="post"] button').click(),
  ]);
  expect(wrongLogin[0].status()).toBe(401);
  await expect(page).toHaveURL(`${baseUrl}beta/login`);
  await expect(page.getByRole("alert")).toHaveText(BETA_MESSAGES.ro.incorrect);
  await expect(page.getByRole("combobox")).toHaveValue("ro");
  cookies = await page.context().cookies(baseUrl);
  expect(cookies.some(cookie => cookie.name === "babelseeker_beta")).toBe(false);
  expect(cookies.find(cookie => cookie.name === "babelseeker_beta_language")?.path).toBe("/play/");
  expect((await page.request.get(`${appUrl}/play/api/rooms`)).status()).toBe(401);

  const loadedScripts: string[] = [];
  const assertNoBrowserFailures = monitorBrowserFailures(page);
  page.on("response", response => {
    if (response.request().resourceType() === "script" && response.status() < 400) {
      loadedScripts.push(new URL(response.url()).pathname);
    }
  });
  await page.locator("#password").fill(betaPassword!);
  const successfulLogin = await Promise.all([
    page.waitForResponse(response =>
      new URL(response.url()).pathname === "/play/beta/login" &&
      response.request().method() === "POST"),
    page.locator('form[method="post"] button').click(),
  ]);
  expect(successfulLogin[0].status()).toBe(303);
  expect(successfulLogin[0].headers().location).toBe("/play/");
  await expect(page).toHaveURL(baseUrl);
  await expect(page.getByRole("combobox").first()).toBeVisible();
  expect((await page.request.get(`${appUrl}/play/api/rooms`)).ok()).toBe(true);

  cookies = await page.context().cookies(baseUrl);
  const sessionCookie = cookies.find(cookie => cookie.name === "babelseeker_beta");
  expect(sessionCookie?.path).toBe("/play/");
  expect(sessionCookie?.httpOnly).toBe(true);
  expect(sessionCookie?.secure).toBe(true);
  expect(cookies.find(cookie => cookie.name === "babelseeker_beta_language")?.path).toBe("/play/");
  const copiedSessionCookie = `${sessionCookie!.name}=${sessionCookie!.value}`;

  await page.getByRole("combobox").first().selectOption("ro");
  await page.getByRole("button", { name: "Intră în Joc" }).click();
  await page.getByRole("button", { name: /Start Joc/ }).click();
  await expect(page.locator(".leaflet-container")).toBeVisible();
  expect(loadedScripts.some(path => path.startsWith("/play/assets/"))).toBe(true);
  expect((await page.request.get(`${appUrl}/play/api/rooms`)).ok()).toBe(true);
  assertNoBrowserFailures();

  const logout = await page.request.post(`${appUrl}/play/beta/logout`, { maxRedirects: 0 });
  expect(logout.status()).toBe(303);
  expect(logout.headers().location).toBe("/play/");
  expect(logout.headers()["set-cookie"]).toContain("Path=/play/");
  expect(logout.headers()["set-cookie"]).toContain("Expires=Thu, 01 Jan 1970 00:00:00 GMT");
  expect((await page.request.get(`${appUrl}/play/api/rooms`, {
    headers: { cookie: copiedSessionCookie },
  })).status()).toBe(401);
  const replayedSubdirectoryGame = await page.request.get(baseUrl, {
    headers: { cookie: copiedSessionCookie },
  });
  expect(replayedSubdirectoryGame.status()).toBe(200);
  expect(await replayedSubdirectoryGame.text()).toContain('action="/play/beta/login"');
  await page.goto(baseUrl);
  await expect(page.getByRole("heading", { name: "BabelSeeker" })).toBeVisible();
  await expect(page.locator("#password")).toBeVisible();
  expect((await page.request.get(`${appUrl}/play/api/rooms`)).status()).toBe(401);
  for (const asset of builtAssets) {
    expect((await page.request.get(new URL(asset, appUrl).toString())).status()).toBe(401);
  }
});

for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 568 }, { width: 740, height: 360 }]) {
  test(`beta login completes a free-map round at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    const assertNoBrowserFailures = monitorBrowserFailures(page);
    const map = await startAuthenticatedRound(page, viewport);
    if (viewport.width > viewport.height) {
      expect(await page.evaluate(() => window.matchMedia("(orientation: landscape)").matches)).toBe(true);
    }
    await expect(map).toBeVisible();
    if (viewport.width === 320 || viewport.width > viewport.height) {
      await navigateMapWithMobileControls(page, map, viewport);
    }
    await placeAndConfirmPin(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
    expect(await map.evaluate(element => element.clientWidth)).toBeGreaterThanOrEqual(viewport.width <= 320 ? 240 : 300);
    assertNoBrowserFailures();
  });
}

async function navigateMapWithMobileControls(
  page: Page,
  map: Locator,
  viewport: { width: number; height: number },
) {
  const zoomIn = page.getByTitle("Zoom In Hartă (+)");
  const zoomOut = page.getByTitle("Zoom Out Hartă (−)");
  const joystick = page.getByTitle("Joystick Navigare Hartă Sus");

  for (const control of [zoomIn, zoomOut, joystick]) {
    await expect(control).toBeVisible();
    const bounds = await control.boundingBox();
    expect(bounds, "Mobile map controls must have visible bounds").not.toBeNull();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.y).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(viewport.width);
    expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(viewport.height);
  }

  const zoomBefore = Number(await map.getAttribute("data-map-zoom"));
  expect(Number.isFinite(zoomBefore), "The map should expose its current zoom level").toBe(true);
  await zoomIn.click();
  await expect.poll(async () => Number(await map.getAttribute("data-map-zoom"))).toBe(zoomBefore + 1);
  await zoomOut.click();
  await expect.poll(async () => Number(await map.getAttribute("data-map-zoom"))).toBe(zoomBefore);

  const mapPane = map.locator(".leaflet-map-pane");
  const paneBefore = await mapPane.getAttribute("style");
  const joystickBounds = (await joystick.boundingBox())!;
  const centerX = joystickBounds.x + joystickBounds.width / 2;
  const centerY = joystickBounds.y + joystickBounds.height / 2;
  await page.mouse.move(centerX, centerY);
  await page.mouse.down();
  await page.mouse.move(centerX + 18, centerY - 12, { steps: 4 });
  await page.waitForTimeout(100);
  await page.mouse.up();
  await expect.poll(() => mapPane.getAttribute("style")).not.toBe(paneBefore);
}

test("beta round keeps an unconfirmed pin after rotating from portrait to landscape", async ({ page }) => {
  const assertNoBrowserFailures = monitorBrowserFailures(page);
  const map = await startAuthenticatedRound(page, { width: 390, height: 844 });

  const placePin = page.getByRole("button", { name: /marcaj.*hartă/i });
  await expect(placePin).toBeVisible({ timeout: 20_000 });
  await placePin.click();

  const selectedPin = page.getByRole("button", { name: "1", exact: true });
  const selectedPinTooltip = page.getByRole("tooltip", { name: /TU · ✓ Confirmă marcajul #1/ });
  const confirmPin = page.getByRole("button", { name: /Confirmă marcajul #1/i });
  await expect(selectedPin).toBeVisible();
  await expect(selectedPinTooltip).toBeVisible();
  await expect(confirmPin).toBeEnabled();

  await page.setViewportSize({ width: 844, height: 390 });
  expect(await page.evaluate(() => window.matchMedia("(orientation: landscape)").matches)).toBe(true);
  await expect(map).toBeVisible();
  await expect(selectedPin).toBeVisible();
  await expect(selectedPinTooltip).toBeVisible();
  await expect(confirmPin).toBeEnabled();

  await confirmPin.click();
  await expect(page.getByRole("button", { name: "Runda Următoare", exact: true })).toBeVisible();
  assertNoBrowserFailures();
});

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

async function stubOptionalDependencies(page: Page, audioDurationSeconds = 2) {
  // Keep the UI flow independent of live map-tile availability.
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    const path = betaBasePath !== "/" && url.pathname.startsWith(betaBasePath)
      ? `/${url.pathname.slice(betaBasePath.length)}`
      : url.pathname;
    if (path.startsWith("/audio/") || path === "/api/tts-stream") {
      await route.fulfill({
        status: 200,
        contentType: "audio/wav",
        body: makeSilentWave(audioDurationSeconds),
      });
      return;
    }
    if (path.endsWith("/api/gemini/hint")) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ hint: "Indiciu de test." }),
      });
      return;
    }
    if (path.startsWith("/src/assets/images/")) {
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

async function startAuthenticatedRound(page: Page, viewport: { width: number; height: number }) {
  await page.setViewportSize(viewport);
  await stubOptionalDependencies(page);
  await page.goto(appUrl);
  await expect(page.getByRole("heading", { name: "BabelSeeker" })).toBeVisible();
  await expect(page.locator("#password")).toBeVisible();

  const unauthenticatedApi = await page.request.get(`${appUrl}/api/rooms`);
  expect(unauthenticatedApi.status()).toBe(401);

  await page.locator("#password").fill(betaPassword!);
  await page.getByRole("button", { name: "Enter game", exact: true }).click();
  await expect(page.getByRole("combobox").first()).toBeVisible();
  const authenticatedApi = await page.request.get(`${appUrl}/api/rooms`);
  expect(authenticatedApi.ok()).toBe(true);

  // Gate language does not change the game's default. Set it explicitly for
  // the Romanian game-flow assertions rather than relying on that default.
  await page.getByRole("combobox").first().selectOption("ro");
  await page.getByRole("button", { name: "Intră în Joc" }).click();
  await page.getByRole("button", { name: /Start Joc/ }).click();
  await expect(page.locator(".leaflet-container")).toBeVisible();

  return page.locator(".leaflet-container").first();
}

test("a failed language download preserves the waiting game and audio, then retries without reload", async ({ page }) => {
  test.setTimeout(30_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.addInitScript(() => {
    const state = { pauseCalls: 0, playCalls: 0, audio: null as HTMLMediaElement | null };
    (window as any).__languageDownloadAudio = state;
    const originalPause = HTMLMediaElement.prototype.pause;
    const originalPlay = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.pause = function () {
      state.pauseCalls += 1;
      return originalPause.call(this);
    };
    HTMLMediaElement.prototype.play = function () {
      state.playCalls += 1;
      state.audio = this;
      return originalPlay.call(this);
    };
  });
  await stubOptionalDependencies(page, 30);

  let failHebrewDownload = true;
  let hebrewDownloadRequests = 0;
  await page.route("**/locales/he.json", async route => {
    hebrewDownloadRequests += 1;
    if (failHebrewDownload) {
      failHebrewDownload = false;
      await route.fulfill({ status: 503, contentType: "text/javascript", body: "" });
      return;
    }
    await route.continue();
  });

  await page.goto(appUrl);
  await page.locator("#password").fill(betaPassword!);
  await page.getByRole("button", { name: "Enter game", exact: true }).click();
  await expect(page.getByRole("combobox").first()).toBeVisible();
  await page.getByRole("combobox").first().selectOption("ro");
  await page.getByRole("button", { name: "Intră în Joc" }).click();
  await expect(page.getByTestId("game-start-button").first()).toBeVisible();

  const languageSelector = page.locator("select[aria-label]").first();
  await languageSelector.selectOption("ar", { timeout: 5_000 });
  await expect(page.locator("html")).toHaveAttribute("lang", "ar-SA");
  await page.waitForFunction(() => {
    const state = (window as any).__languageDownloadAudio;
    return state.audio && !state.audio.paused;
  });
  const audioBeforeFailure = await page.evaluate(() => {
    const state = (window as any).__languageDownloadAudio;
    return {
      pauseCalls: state.pauseCalls,
      playCalls: state.playCalls,
      src: state.audio?.currentSrc || state.audio?.src,
      currentTime: state.audio?.currentTime,
      paused: state.audio?.paused,
    };
  });

  await languageSelector.selectOption("he");
  const errorBanner = page.getByRole("alert");
  await expect(errorBanner).toContainText("تعذّر تنزيل اللغة المحددة");
  await expect(errorBanner).toHaveAttribute("dir", "rtl");
  await expect(languageSelector).toHaveValue("ar");
  await expect(page.getByTestId("game-start-button").first()).toBeVisible();
  const audioAfterFailure = await page.evaluate(() => {
    const state = (window as any).__languageDownloadAudio;
    return {
      pauseCalls: state.pauseCalls,
      playCalls: state.playCalls,
      src: state.audio?.currentSrc || state.audio?.src,
      currentTime: state.audio?.currentTime,
      paused: state.audio?.paused,
    };
  });
  expect(audioAfterFailure.pauseCalls).toBe(audioBeforeFailure.pauseCalls);
  expect(audioAfterFailure.playCalls).toBe(audioBeforeFailure.playCalls);
  expect(audioAfterFailure.src).toBe(audioBeforeFailure.src);
  expect(audioAfterFailure.paused).toBe(false);
  expect(audioAfterFailure.currentTime).toBeGreaterThanOrEqual(audioBeforeFailure.currentTime);

  const gameUrl = page.url();
  await page.getByRole("button", { name: "إعادة محاولة التنزيل" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "he-IL");
  await expect(languageSelector).toHaveValue("he");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(page.getByTestId("game-start-button").first()).toBeVisible();
  expect(page.url()).toBe(gameUrl);
});

async function expectGateLanguage(page: Page, code: BetaLanguage) {
  const text = BETA_MESSAGES[code];
  await expect(page.locator("html")).toHaveAttribute("lang", code);
  await expect(page.locator("html")).toHaveAttribute("dir", betaDirection(code));
  await expect(page.locator(".beta-gate")).toHaveAttribute("dir", betaDirection(code));
  await expect(page).toHaveTitle(`BabelSeeker — ${text.title}`);
  await expect(page.locator(".beta-subtitle")).toHaveText(text.title);
  await expect(page.locator(".beta-instructions")).toHaveText(text.instructions);
  await expect(page.locator(".beta-language-label")).toHaveText(text.language);
  await expect(page.locator(".beta-password-label")).toHaveText(text.password);
  await expect(page.locator(".beta-enter")).toHaveText(text.enter);
  await expect(page.locator(".beta-note")).toHaveText(text.note);
  await expect(page.locator(".beta-apply")).toHaveText(text.apply);
  await expect(page.locator("#language")).toHaveValue(code);
  await expect(page.locator('input[type="hidden"][name="lang"]')).toHaveValue(code);
}

test("selecting Magyar immediately translates the whole gate without submitting or losing the password @subdirectory", async ({ page }) => {
  const assertNoBrowserFailures = monitorBrowserFailures(page);
  const requests: { method: string; url: string }[] = [];
  page.on("request", request => requests.push({ method: request.method(), url: request.url() }));
  await page.goto(betaUrl());
  await expectGateLanguage(page, "en");
  await expect(page.locator(".beta-apply")).toBeHidden();
  const password = page.locator("#password");
  const typed = "unsubmitted-language-test";
  await password.fill(typed);
  const before = requests.length;
  await page.locator("#language").selectOption("hu");
  await expectGateLanguage(page, "hu");
  await expect(password).toHaveValue(typed);
  expect(requests.slice(before)).toEqual([]);
  expect(page.url()).toBe(`${betaUrl()}?lang=hu`);
  expect((await page.context().cookies(betaUrl())).find(cookie => cookie.name === "babelseeker_beta_language")?.value).toBe("hu");
  await page.reload();
  await expectGateLanguage(page, "hu");
  await page.goto(betaUrl()); // Verify the cookie too, independently of ?lang.
  await expectGateLanguage(page, "hu");
  await password.fill(typed);
  for (const code of Object.keys(BETA_MESSAGES) as BetaLanguage[]) {
    await page.locator("#language").selectOption(code);
    await expectGateLanguage(page, code);
    await expect(password).toHaveValue(typed);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  }
  await page.locator("#language").evaluate((select: HTMLSelectElement) => {
    for (const code of ["ro", "ar", "hu", "he", "fr", "hu"]) {
      select.value = code;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    }
  });
  await expectGateLanguage(page, "hu");
  await expect(password).toHaveValue(typed);
  expect(requests.some(request => request.method === "POST")).toBe(false);
  expect(requests.every(request => !request.url.includes(typed))).toBe(true);
  expect(await page.evaluate(value =>
    document.cookie.includes(value) ||
    Object.values(localStorage).some(item => String(item).includes(value)) ||
    Object.values(sessionStorage).some(item => String(item).includes(value)), typed)).toBe(false);
  assertNoBrowserFailures();
  const response = await Promise.all([
    page.waitForResponse(response => response.request().method() === "POST"),
    page.locator(".beta-enter").click(),
  ]);
  expect(response[0].status()).toBe(401); // Changes did not consume attempts.
  expect(new URLSearchParams(response[0].request().postData()!).get("lang")).toBe("hu");
  await expect(page.getByRole("alert")).toHaveText(BETA_MESSAGES.hu.incorrect);
  await password.fill("preserved-after-error");
  for (const code of Object.keys(BETA_MESSAGES) as BetaLanguage[]) {
    await page.locator("#language").selectOption(code);
    await expectGateLanguage(page, code);
    await expect(page.getByRole("alert")).toHaveText(BETA_MESSAGES[code].incorrect);
    await expect(password).toHaveValue("preserved-after-error");
  }
  for (const resource of ["assets/test.js", "api/rooms", "locales/he.json", "server.ts"]) {
    expect((await page.request.get(`${betaUrl()}${resource}`)).status()).toBe(401);
  }
});

test("language persists through blocked cookies and reveals the explicit fallback if all persistence is unavailable @subdirectory", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(document, "cookie", {
      get() { return ""; },
      set() { throw new Error("Cookie persistence denied"); },
    });
  });
  await page.goto(`${betaUrl()}?lang=ro`);
  await page.locator("#password").fill("stay-in-field");
  await page.locator("#language").selectOption("hu");
  await expectGateLanguage(page, "hu");
  await expect(page.locator("#password")).toHaveValue("stay-in-field");
  await expect(page.locator(".beta-apply")).toBeHidden();
  await page.reload();
  await expectGateLanguage(page, "hu");
  await page.evaluate(() => {
    history.replaceState = () => { throw new Error("History persistence denied"); };
  });
  await page.locator("#language").selectOption("he");
  await expectGateLanguage(page, "he");
  await expect(page.locator(".beta-apply")).toBeVisible();
  await expect(page.getByRole("status")).toHaveText(BETA_MESSAGES.he.apply);
  await page.locator(".beta-apply").click();
  await expect(page).toHaveURL(`${betaUrl()}?lang=he`);
  await expectGateLanguage(page, "he");
});

test("ZAPI recalculates contact and leaves controls usable after live RTL language changes", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
  await page.clock.pauseAt(new Date("2026-01-01T00:00:00Z"));
  await page.setViewportSize({ width: 390, height: 1200 });
  await page.goto(betaUrl());
  for (const code of ["ar", "he", "hu"] as const) {
    await page.locator("#language").selectOption(code);
    await expectGateLanguage(page, code);
    await page.locator("#language").evaluate((select: HTMLSelectElement) => {
      // selectOption changes the value without moving focus from the password.
      // Simulate leaving the selector before measuring the inactivity delay.
      select.focus();
      select.blur();
    });
    await page.clock.runFor(11200);
    await expect(page.locator(".beta-zapi-flight")).toHaveAttribute("data-phase", "language");
    const point = (await page.locator(".beta-wand-point").boundingBox())!;
    const control = (await page.locator("#language").boundingBox())!;
    expect(Math.abs(point.x - (betaDirection(code) === "rtl" ? control.x : control.x + control.width))).toBeLessThan(2);
    await page.locator("#password").fill("still-editable");
    await expect(page.locator(".beta-zapi-flight")).toHaveAttribute("data-phase", "idle");
    await expect(page.locator("#password")).toHaveValue("still-editable");
    // Preserve the original face during language changes and pointer interaction.
    await page.mouse.move(0, 0);
    await expect(page.locator(".beta-zapi-pupil")).toHaveCount(0);
    await page.setViewportSize({ width: 320, height: 568 });
    await expect.poll(async () => {
      const r = (await page.locator(".beta-zapi-art").boundingBox())!;
      return r.x >= 0 && r.y >= 0 && r.x + r.width <= 320 && r.y + r.height <= 568;
    }).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await page.setViewportSize({ width: 390, height: 1200 });
    await page.locator("#language").scrollIntoViewIfNeeded();
  }
});

test("beta language works without JavaScript, with keyboard selection and on narrow RTL screens @subdirectory", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, locale: "ro-RO", viewport: { width: 320, height: 568 } });
  const page = await context.newPage();
  const requests: string[] = [];
  page.on("request", request => requests.push(request.url()));
  try {
    await page.goto(betaUrl());
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.locator(".beta-zapi-art")).toBeVisible();
    await expect(page.getByLabel("Language", { exact: true })).toHaveValue("en");
    await expect(page).toHaveTitle("BabelSeeker — Private playtest");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("combobox")).toBeFocused();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "Apply language" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("html")).toHaveAttribute("lang", "ro");
    await page.reload();
    await expect(page.getByRole("combobox")).toHaveValue("ro");
    for (const [code, text] of Object.entries(BETA_MESSAGES)) {
      await page.getByRole("combobox").selectOption(code);
      await page.locator('form[method="get"] button').click();
      await expect(page.locator("html")).toHaveAttribute("lang", code);
      await expect(page.getByLabel(text.password, { exact: true })).toBeVisible();
      await expect(page.getByRole("button", { name: text.enter, exact: true })).toBeVisible();
      await expect(page.locator("small")).toHaveText(text.note);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    }
    for (const code of ["ar", "he"] as const) {
      const text = BETA_MESSAGES[code];
      await page.getByRole("combobox").selectOption(code);
      await page.locator('form[method="get"] button').click();
      await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
      await page.locator("#password").fill("wrong-language-browser-test");
      await page.locator('form[method="post"] button').click();
      await expect(page.getByRole("alert")).toHaveText(text.incorrect);
      await expect(page.getByRole("combobox")).toHaveValue(code);
      await page.reload();
      await expect(page.getByRole("combobox")).toHaveValue(code);
      await page.setViewportSize({ width: 568, height: 320 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(568);
      await page.locator('form[method="post"] button').scrollIntoViewIfNeeded();
      await expect(page.locator('form[method="post"] button')).toBeInViewport();
      await page.setViewportSize({ width: 320, height: 568 });
    }
    expect(requests.every(url => [betaBasePath, `${betaBasePath}beta/login`].includes(new URL(url).pathname))).toBe(true);
    for (const path of ["/api/rooms", "/assets/test.js", "/audio/intro.wav", "/locales/he.json", "/server.ts", "/src/i18n.ts", "/.env"]) {
      expect((await page.request.get(`${appUrl}${path}`)).status()).toBe(401);
    }
    await page.goto(`${betaUrl()}?lang=unsupported`);
    await expect(page.getByRole("combobox")).toHaveValue("en");
    await page.goto(betaUrl());
    await expect(page.getByRole("combobox")).toHaveValue("en");
  } finally {
    await context.close();
  }
});

test("ZAPI has real contact, a 2-second pause, dust, retreat and a 10-second idle wait", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
  await page.clock.pauseAt(new Date("2026-01-01T00:00:00Z"));
  for (const [language, width] of [["en", 1280], ["fr", 320], ["ar", 320], ["he", 390]] as const) {
    await page.setViewportSize({ width, height: 1200 });
    const response = await page.goto(`${appUrl}/?lang=${language}`);
    expect(response!.headers()["content-security-policy"]).toContain("img-src data:");
    await expect(page.locator(".beta-zapi-art")).toHaveCount(1);
    await expect(page.locator(".beta-zapi-flight")).toHaveAttribute("aria-hidden", "true");
    // Advance the browser clock: exercise the controller itself, not a second
    // test-only animation or manually assigned phase/position.
    const frame = async (elapsed: number) => {
      await page.clock.runFor(elapsed);
      return page.evaluate(() => {
      const opacity = (selector: string) => Number(getComputedStyle(document.querySelector(selector)!, "::after").opacity);
      const point = document.querySelector(".beta-wand-point")!.getBoundingClientRect();
      const fairy = document.querySelector(".beta-zapi-art")!.getBoundingClientRect();
      return {
        language: opacity(".beta-language-target"), password: opacity(".beta-password-target"),
        phase: (document.querySelector(".beta-zapi-flight") as HTMLElement).dataset.phase,
        dust: document.querySelectorAll(".beta-zapi-dust").length,
        point: { x: point.x + point.width / 2, y: point.y + point.height / 2 },
        fairy: { x: fairy.x, right: fairy.right, top: fairy.top, bottom: fairy.bottom },
      };
      });
    };
    const initial = await frame(0);
    expect(initial.language).toBe(0);
    expect((await frame(800)).language).toBe(0);
    const first = await frame(200);
    expect(first.language).toBe(1);
    expect(first.phase).toBe("language");
    expect(first.password).toBe(0);
    const selector = (await page.locator("#language").boundingBox())!;
    expect(Math.abs(first.point.x - (language === "ar" || language === "he" ? selector.x : selector.x + selector.width))).toBeLessThan(1);
    expect(Math.abs(first.point.y - (selector.y + 14))).toBeLessThan(1);
    const held = await frame(1890);
    expect(held.phase).toBe("language");
    expect(held.point).toEqual(first.point);
    const transit = await frame(410);
    expect(transit.phase).toBe("transit");
    expect(transit.language).toBe(0);
    expect(transit.password).toBe(0);
    expect(transit.dust).toBeGreaterThan(0);
    expect(transit.dust).toBeLessThanOrEqual(18);
    expect(transit.point.y).toBeGreaterThan(first.point.y);
    const second = await frame(1200);
    expect(second.phase).toBe("password");
    expect(second.language).toBe(0);
    expect(second.password).toBe(1);
    const password = (await page.locator("#password").boundingBox())!;
    expect(Math.abs(second.point.x - (language === "ar" || language === "he" ? password.x : password.x + password.width))).toBeLessThan(1);
    expect(Math.abs(second.point.y - (password.y + 14))).toBeLessThan(1);
    expect(transit.point.y).toBeLessThan(second.point.y);
    expect(second.fairy.x).toBeGreaterThanOrEqual(0);
    expect(second.fairy.right).toBeLessThanOrEqual(width);
    expect((await frame(800)).phase).toBe("retreat");
    const finished = await frame(800);
    expect(finished.phase).toBe("idle");
    expect(finished.language).toBe(0);
    expect(finished.password).toBe(0);
    expect(finished.dust).toBe(0);
    expect(finished.fairy.top).toBeGreaterThanOrEqual(0);
    expect(finished.fairy.bottom).toBeLessThanOrEqual(1200);
    await expect(page.locator(".beta-zapi-pupil")).toHaveCount(0);
    await page.mouse.move(width - 2, 2);
    await page.mouse.move(2, 1190);
    expect((await page.locator(".beta-zapi-art").boundingBox())!.x).toBe(finished.fairy.x);
    expect((await frame(9400)).phase).toBe("idle");
    // Pointer movement outside the form must not restart the idle countdown.
    await page.mouse.move(width - 1, 1199);
    expect((await frame(800)).phase).toBe("approach");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.locator("#password").fill("typing-is-not-blocked");
    await expect(page.locator("#password")).toHaveValue("typing-is-not-blocked");
    expect((await frame(30000)).phase).toBe("idle");
    expect((await frame(0)).language).toBe(0);
    await page.locator("#password").dispatchEvent("compositionstart");
    await page.locator("#password").evaluate((field: HTMLInputElement) => field.blur());
    expect((await frame(11000)).phase).toBe("idle");
    await page.locator("#password").dispatchEvent("compositionend");
    expect((await frame(9900)).phase).toBe("idle");
    expect((await frame(300)).phase).toBe("approach");
  }
});

test("reduced motion leaves beta controls static and usable", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(appUrl);
  await expect(page.locator(".beta-zapi-art")).toBeVisible();
  await expect(page.locator(".beta-zapi-art")).toHaveCSS("opacity", "1");
  await expect(page.locator(".beta-zapi-art")).toHaveCSS("animation-name", "none");
  for (const selector of [".beta-language-target", ".beta-password-target"]) {
    expect(await page.locator(selector).evaluate(element => ({
      animation: getComputedStyle(element, "::after").animationName,
      opacity: getComputedStyle(element, "::after").opacity,
    }))).toEqual({ animation: "none", opacity: "0" });
  }
  await page.getByRole("combobox").selectOption("ro");
  await expectGateLanguage(page, "ro");
  await expect(page.getByRole("combobox")).toHaveValue("ro");
  await page.locator("#password").fill("still-usable");
  await expect(page.locator("#password")).toHaveValue("still-usable");
});

test("ZAPI progresses in real time and preserves her original face on touch", async ({ page }) => {
  const assertNoBrowserFailures = monitorBrowserFailures(page);
  await page.setViewportSize({ width: 390, height: 1000 });
  await page.goto(appUrl);
  const flight = page.locator(".beta-zapi-flight");
  await expect(flight).toHaveAttribute("data-phase", "language");
  const contact = await page.locator(".beta-wand-point").boundingBox();
  await page.screenshot({ path: "generated-artifacts/zapi-language-contact.jpg" });
  await page.waitForTimeout(1500);
  await expect(flight).toHaveAttribute("data-phase", "language");
  const heldContact = (await page.locator(".beta-wand-point").boundingBox())!;
  // Mobile SVG geometry can round by a fraction of a CSS pixel between frames.
  for (const coordinate of ["x", "y", "width", "height"] as const) {
    expect(heldContact[coordinate]).toBeCloseTo(contact![coordinate], 0);
  }
  await expect(flight).toHaveAttribute("data-phase", "transit");
  await expect(page.locator(".beta-zapi-dust").first()).toBeVisible();
  await page.waitForTimeout(550);
  await page.screenshot({ path: "generated-artifacts/zapi-stardust.jpg" });
  await expect(flight).toHaveAttribute("data-phase", "password");
  await page.screenshot({ path: "generated-artifacts/zapi-password-contact.jpg" });
  await expect(flight).toHaveAttribute("data-phase", "idle");
  await expect(page.locator(".beta-zapi-dust")).toHaveCount(0);
  const home = await page.locator(".beta-zapi-art").boundingBox();
  await page.touchscreen.tap(2, 998);
  await expect(page.locator(".beta-zapi-pupil")).toHaveCount(0);
  await page.touchscreen.tap(388, 2);
  const afterTouch = (await page.locator(".beta-zapi-art").boundingBox())!;
  for (const coordinate of ["x", "y", "width", "height"] as const) {
    expect(afterTouch[coordinate]).toBeCloseTo(home![coordinate], 0);
  }
  await page.screenshot({ path: "generated-artifacts/zapi-rest-gaze.jpg" });
  assertNoBrowserFailures();
});

test("ZAPI stops for selection, submission, hidden pages and live motion preference changes", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
  await page.clock.pauseAt(new Date("2026-01-01T00:00:00Z"));
  await page.setViewportSize({ width: 390, height: 1100 });
  await page.goto(appUrl);
  const flight = page.locator(".beta-zapi-flight");
  const language = page.locator("#language");
  const password = page.locator("#password");
  await page.clock.runFor(1100);
  await expect(flight).toHaveAttribute("data-phase", "language");
  await language.focus();
  await language.selectOption("fr");
  await page.clock.runFor(30000);
  await expect(flight).toHaveAttribute("data-phase", "idle");
  await expect(language).toBeFocused();
  await expect(language).toHaveValue("fr");
  await expect(page.locator(".beta-contact")).toHaveCount(0);
  await language.evaluate((field: HTMLSelectElement) => field.blur());
  await page.clock.runFor(10200);
  await expect(flight).toHaveAttribute("data-phase", "approach");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(flight).toHaveAttribute("data-phase", "reduced");
  const resting = await page.locator(".beta-zapi-art").boundingBox();
  await page.mouse.move(2, 1090);
  await page.clock.runFor(30000);
  expect(await page.locator(".beta-zapi-art").boundingBox()).toEqual(resting);
  await expect(page.locator(".beta-zapi-pupil")).toHaveCount(0);
  await expect(page.locator(".beta-zapi-dust")).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(flight).toHaveAttribute("data-phase", "idle");
  await page.clock.runFor(9900);
  await expect(flight).toHaveAttribute("data-phase", "idle");
  await page.clock.runFor(300);
  await expect(flight).toHaveAttribute("data-phase", "approach");
  // Browser visibility is read-only. Simulate its change without adding an app
  // debug hook or weakening the real visibility guard.
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.clock.runFor(30000);
  await expect(flight).toHaveAttribute("data-phase", "idle");
  await page.evaluate(() => {
    delete (document as unknown as { hidden?: boolean }).hidden;
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.clock.runFor(9900);
  await expect(flight).toHaveAttribute("data-phase", "idle");
  await page.clock.runFor(300);
  await expect(flight).toHaveAttribute("data-phase", "approach");
  await password.fill("incorrect-decoration-test");
  await password.dispatchEvent("select");
  await expect(password).toBeFocused();
  // Cancel just this test's first navigation, after the real submit handler,
  // so its stopped state remains observable; the next submit is fully native.
  await page.locator('form[method="post"]').evaluate((form: HTMLFormElement) => {
    form.addEventListener("submit", event => event.preventDefault(), { once: true });
    form.requestSubmit();
  });
  await expect(flight).toHaveAttribute("data-phase", "submitted");
  await page.clock.runFor(30000);
  await expect(flight).toHaveAttribute("data-phase", "submitted");
  await expect(page.locator(".beta-contact")).toHaveCount(0);
  await page.locator('form[method="post"] button').click();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(password).toHaveValue("");
  await password.fill("retry-still-works");
  await page.clock.runFor(30000);
  await expect(flight).toHaveAttribute("data-phase", "idle");
  await expect(password).toHaveValue("retry-still-works");
});

test("ZAPI stays on-screen across scroll, resize, short screens and RTL error layout", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
  await page.clock.pauseAt(new Date("2026-01-01T00:00:00Z"));
  for (const language of ["en", "ar", "he"]) {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto(`${appUrl}/?lang=${language}`);
    await page.clock.runFor(1200);
    const check = async (width: number, height: number) => {
      // Viewport/media events are delivered asynchronously by Chromium even
      // when JS timers are paused. Wait for the real layout handler, not a sleep.
      await expect.poll(async () => {
        const bounds = (await page.locator(".beta-zapi-art").boundingBox())!;
        return bounds.x >= 0 && bounds.y >= 0 &&
          bounds.x + bounds.width <= width && bounds.y + bounds.height <= height;
      }).toBe(true);
      const r = (await page.locator(".beta-zapi-art").boundingBox())!;
      expect(r.x).toBeGreaterThanOrEqual(0);
      expect(r.y).toBeGreaterThanOrEqual(0);
      expect(r.x + r.width).toBeLessThanOrEqual(width);
      expect(r.y + r.height).toBeLessThanOrEqual(height);
      for (const control of await page.locator("select:visible,input:not([type=hidden]):visible,button:visible").all()) {
        const c = (await control.boundingBox())!;
        expect(r.x + r.width <= c.x || r.x >= c.x + c.width ||
          r.y + r.height <= c.y || r.y >= c.y + c.height).toBe(true);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    };
    await check(320, 568);
    await page.locator("#password").fill("wrong-rtl-layout-test");
    await page.locator('form[method="post"] button').click();
    await expect(page.getByRole("alert")).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.clock.runFor(100);
    await check(320, 568);
    await page.setViewportSize({ width: 740, height: 360 });
    await page.clock.runFor(100);
    await check(740, 360);
  }
});

// Last: exhausting the shared IP bucket must not interfere with the game tests.
test("throttled beta response preserves the selected language and protects the game", async ({ page }) => {
  await page.goto(`${appUrl}/?lang=fr`);
  let status = 0;
  for (let attempt = 0; attempt < 13 && status !== 429; attempt++) {
    const response = await page.request.post(`${appUrl}/beta/login`, {
      form: { password: "wrong-throttle-browser-test", lang: "fr" },
    });
    status = response.status();
    if (status === 429) expect(response.headers()["retry-after"]).toMatch(/^[1-9]\d*$/);
  }
  expect(status).toBe(429);
  await page.locator("#password").fill("wrong-throttle-browser-test");
  const response = await Promise.all([
    page.waitForResponse(response => response.url().endsWith("/beta/login") && response.request().method() === "POST"),
    page.getByRole("button", { name: BETA_MESSAGES.fr.enter, exact: true }).click(),
  ]);
  expect(response[0].status()).toBe(429);
  const retryAfter = Number(response[0].headers()["retry-after"]);
  expect(retryAfter).toBeGreaterThan(0);
  const alert = page.getByRole("alert");
  await expect(alert).toContainText(BETA_MESSAGES.fr.throttled);
  await expect(alert).toContainText(BETA_MESSAGES.fr.waitTime.replace("{seconds}", String(retryAfter)));
  await expect(alert).not.toContainText("wrong-throttle-browser-test");
  await expect(page.getByRole("combobox")).toHaveValue("fr");
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  expect((await page.request.get(`${appUrl}/api/rooms`)).status()).toBe(401);

  await page.locator("#password").fill("preserved-while-throttled");
  await page.waitForTimeout(1100);
  let remaining = retryAfter;
  for (const code of Object.keys(BETA_MESSAGES) as BetaLanguage[]) {
    await page.locator("#language").selectOption(code);
    await expectGateLanguage(page, code);
    const seconds = Number((await alert.textContent())!.match(/\d+/)![0]);
    expect(seconds).toBeLessThanOrEqual(remaining);
    expect(seconds).toBeLessThanOrEqual(Math.max(0, retryAfter - 1));
    remaining = seconds;
    await expect(alert).toHaveText(`${BETA_MESSAGES[code].throttled} ${BETA_MESSAGES[code].waitTime.replace("{seconds}", String(seconds))}`);
    await expect(page.locator("#password")).toHaveValue("preserved-while-throttled");
  }
  await page.locator("#language").selectOption("fr");

  // The isolated browser server uses a 3-second lockout; production remains 10 minutes.
  await page.waitForTimeout(retryAfter * 1000 + 100);
  await page.locator("#password").fill(betaPassword!);
  const unlockedLogin = await Promise.all([
    page.waitForResponse(response =>
      response.url().endsWith("/beta/login") && response.request().method() === "POST"),
    page.getByRole("button", { name: BETA_MESSAGES.fr.enter, exact: true }).click(),
  ]);
  expect(unlockedLogin[0].status()).toBe(303);
  await expect(page.getByRole("combobox").first()).toBeVisible();
  expect((await page.request.get(`${appUrl}/api/rooms`)).ok()).toBe(true);
});
