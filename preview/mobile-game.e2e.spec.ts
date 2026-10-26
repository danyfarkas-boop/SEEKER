import { spawn, type ChildProcess } from "node:child_process";
import { readFile } from "node:fs/promises";
import { createServer } from "node:net";
import path from "node:path";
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
      BABELSEEKER_MEDIA_DIR: path.resolve("media/audio"),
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

test("beta is fully unlocked and original ZAPI loads while the map fills the play area", async ({ page }) => {
  await stubOptionalDependencies(page);
  await page.goto(betaUrl());
  await page.locator("#password").fill(betaPassword!);
  await page.getByRole("button", { name: "Enter game", exact: true }).click();
  await page.getByRole("combobox").first().selectOption("ro");
  await page.getByRole("button", { name: "Intră în Joc", exact: true }).click();
  await expect(page.getByText("Beta gratuită · Toate categoriile și zonele · 3 pinuri").filter({ visible: true })).toBeVisible();
  const categories = page.locator('[data-testid^="category-"]:visible');
  expect(await categories.count()).toBe(8);
  for (let index = 0; index < 8; index++) {
    const category = categories.nth(index);
    expect(await category.innerText()).not.toContain("🔒");
    await category.click();
    await expect(category).toHaveAttribute("aria-pressed", "true");
  }
  const original = page.locator('img[data-zapi-original="true"]:visible').first();
  await expect.poll(() => original.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(1024);
  const originalBytes = await page.request.get(new URL(await original.getAttribute("src") || "", appUrl).toString());
  expect(originalBytes.headers()["content-type"]).toContain("image/jpeg");
  await page.getByTestId("game-start-button").filter({ visible: true }).click();
  const intro = page.getByRole("heading", { name: "ZAPI se ascunde! Ascultă indiciul:", exact: true });
  await expect(intro).toBeVisible({ timeout: 20_000 });
  await expect(intro).toBeHidden({ timeout: 20_000 });
  await expect(page.getByRole("button", { name: "Runda Următoare", exact: true })).toHaveCount(0);
  const map = page.locator(".leaflet-container:visible").first();
  for (const viewport of [{ width: 390, height: 844 }, { width: 740, height: 360 }, { width: 1280, height: 900 }]) {
    await page.setViewportSize(viewport);
    await expect(map).toBeVisible();
    const bounds = (await map.boundingBox())!;
    expect(bounds.width).toBeGreaterThan(viewport.width * 0.9);
    expect(bounds.height).toBeGreaterThan(viewport.height * 0.8);
    await expect(page.locator('img[data-zapi-original="true"]:visible').first()).toBeInViewport();
    await expect(page.getByTestId("map-pin-actions")).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
    await page.screenshot({ path: `generated-artifacts/beta-map-${viewport.width}x${viewport.height}.jpg` });
  }
  await page.getByRole("button", { name: "Deschide meniul", exact: true }).click();
  const closeMenu = page.getByRole("button", { name: "Close menu", exact: true });
  await expect(closeMenu).toBeVisible();
  await closeMenu.click();
  await expect(closeMenu).toHaveCount(0);
  await expect(page.getByTestId("map-pin-actions")).toBeInViewport({ ratio: 1 });
  const recording = await page.request.get(`${betaUrl()}api/tts-stream?lang=ro&text=${encodeURIComponent("M-am ascuns lângă o arenă antică monumentală unde luptau gladiatorii acum două milenii!")}`);
  expect(recording.status()).toBe(200);
  expect((await recording.body()).subarray(0, 4).toString()).toBe("RIFF");
});

test("post-round images retry, blocked AI preserves the question, and first-badge progress records the location once", async ({ page }) => {
  await stubOptionalDependencies(page);
  await page.route("**/api/gemini/hide", route => route.fulfill({
    status: 200, contentType: "application/json", body: JSON.stringify({
      lat: 41.8902, lng: 12.4922, message: "M-am ascuns lângă o arenă antică monumentală unde luptau gladiatorii acum două milenii!",
      cityCountry: "Roma, Italia", landmarkInfo: "Colosseum", categoryId: "historical",
    }),
  }));
  let allowRegionalImage = false;
  await page.route("**/api/location-image**", async route => {
    if (!allowRegionalImage && new URL(route.request().url()).searchParams.get("zoom") === "13") {
      return route.fulfill({ status: 503, contentType: "application/json", body: '{"code":"LOCATION_IMAGE_UNAVAILABLE"}' });
    }
    return route.continue();
  });
  await page.route("**/api/gemini/professor-qa", route => route.fulfill({
    status: 503, contentType: "application/json", body: JSON.stringify({
      code: "GAME_AI_ACCESS_DENIED", error: "AI-ul nu este disponibil acum.", consumeQuestionQuota: false,
    }),
  }));
  await page.goto(betaUrl());
  await page.locator("#password").fill(betaPassword!);
  await page.getByRole("button", { name: "Enter game", exact: true }).click();
  await page.getByRole("combobox").first().selectOption("ro");
  await page.getByRole("button", { name: "Intră în Joc", exact: true }).click();
  await page.getByTestId("category-historical").filter({ visible: true }).click();
  await page.getByTestId("game-start-button").filter({ visible: true }).click();
  const opening = page.getByRole("heading", { name: "ZAPI se ascunde! Ascultă indiciul:", exact: true });
  await expect(opening).toBeVisible({ timeout: 20_000 });
  await expect(opening).toBeHidden({ timeout: 20_000 });
  await placeAndConfirmPin(page);
  const state = await page.evaluate(() => JSON.parse(localStorage.getItem("babel_seeker_mastery_v1") || "{}"));
  expect(state.subjectProgress.historical.roundsCompletedInCurrentLevel).toBe(1);
  expect(state.lastPenaltyApplied.pointsDeducted).toBe(1000);
  expect(state.visitedLocationIds.length).toBe(1);
  expect(state.requiredLocationIds.length).toBeGreaterThan(7);
  await expect.poll(() => page.getByTestId("location-image-0").evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await expect(page.getByTestId("retry-location-image-1")).toBeVisible();
  allowRegionalImage = true;
  await page.getByTestId("retry-location-image-1").click();
  await expect.poll(() => page.getByTestId("location-image-1").evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await page.screenshot({ path: "generated-artifacts/post-round-real-satellite-images.jpg" });
  await page.getByRole("button", { name: /Deschideți fereastra Zapi/ }).click();
  const question = page.getByPlaceholder(/Întreab-o pe Zapi/);
  const text = "Când a fost construit Colosseumul?";
  await question.fill(text);
  await page.getByRole("button", { name: "Întreabă", exact: true }).click();
  await expect(question).toHaveValue(text);
  await expect(page.getByText("Serviciul AI nu are acces cu cheia configurată. Întrebarea este păstrată și nu a fost consumată.")).toBeVisible();
  await page.getByRole("button", { name: /Vizualizați insigne/ }).click();
  const progress = page.getByTestId("first-badge-location-progress");
  await expect(progress).toContainText(`1 / ${state.requiredLocationIds.length}`);
  await expect(progress).toContainText("−1.000");
  await page.screenshot({ path: "generated-artifacts/first-badge-unique-location-progress.jpg" });
});

for (const cancelBeforePlayback of [false, true]) {
  test(`hint text waits for delayed voice${cancelBeforePlayback ? " and skipping cancels late playback" : " and remains until long speech ends"}`, async ({ page }) => {
    await stubOptionalDependencies(page);
    await page.addInitScript(() => {
      const originalAudio = window.Audio;
      (window as any).__speechTimingAudio = [];
      window.Audio = class extends originalAudio {
        constructor(...args: ConstructorParameters<typeof Audio>) {
          super(...args);
          (window as any).__speechTimingAudio.push(this);
        }
      };
    });
    let release!: () => void;
    const gate = new Promise<void>(resolve => { release = resolve; });
    let requested!: () => void;
    const pending = new Promise<void>(resolve => { requested = resolve; });
    await page.route("**/api/tts-stream**", async route => {
      if (!new URL(route.request().url()).searchParams.has("text")) return route.fallback();
      requested();
      await gate;
      // 24 here produces 12 seconds of PCM16 audio with this fixture.
      await route.fulfill({ status: 200, contentType: "audio/wav", body: makeSilentWave(24) }).catch(() => {});
    });
    try {
      await page.goto(betaUrl());
      await page.locator("#password").fill(betaPassword!);
      await page.getByRole("button", { name: "Enter game", exact: true }).click();
      await page.getByRole("combobox").first().selectOption("ro");
      await page.getByRole("button", { name: "Intră în Joc", exact: true }).click();
      await page.getByTestId("game-start-button").filter({ visible: true }).click();
      const heading = page.getByRole("heading", { name: "ZAPI se ascunde! Ascultă indiciul:", exact: true });
      await expect(heading).toBeVisible({ timeout: 20_000 });
      await pending;
      const progress = page.locator("[data-speech-progress]:visible");
      if (cancelBeforePlayback) {
        await page.getByRole("button", { name: /Jocul continuă în/ }).click();
        await expect(heading).toBeHidden();
        release();
        await page.waitForTimeout(600);
        expect(await page.evaluate(() => (window as any).__speechTimingAudio.every((audio: HTMLAudioElement) => audio.paused))).toBe(true);
      } else {
        await page.waitForTimeout(9_500);
        await expect(heading).toBeVisible();
        await expect(progress).toHaveAttribute("data-speech-progress", "0.03");
        release();
        await page.waitForFunction(() => (window as any).__speechTimingAudio.some((audio: HTMLAudioElement) =>
          audio.src.includes("text=") && !audio.paused && audio.currentTime > 9), undefined, { timeout: 20_000 });
        await expect(heading).toBeVisible();
        await expect.poll(async () => Number(await progress.getAttribute("data-speech-progress"))).toBeGreaterThan(0.6);
        await expect(heading).toBeHidden({ timeout: 10_000 });
        expect(await page.evaluate(() => (window as any).__speechTimingAudio.every((audio: HTMLAudioElement) => audio.paused))).toBe(true);
      }
    } finally { release(); }
  });
}

async function navigateMapWithMobileControls(
  page: Page,
  map: Locator,
  viewport: { width: number; height: number },
) {
  const toggle = page.getByTestId("map-workspace-toggle");
  const wasCollapsed = !(await page.getByTitle("Joystick Navigare Hartă Sus").isVisible());
  if (wasCollapsed) await toggle.click();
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
  await joystick.focus();
  await expect(joystick).toBeFocused();
  await expect.poll(() => joystick.evaluate(element => getComputedStyle(element).boxShadow)).not.toBe("none");
  for (const key of ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]) {
    const paneBefore = await mapPane.getAttribute("style");
    await page.keyboard.press(key);
    await expect.poll(() => mapPane.getAttribute("style")).not.toBe(paneBefore);
  }
  await expect(page.getByRole("button", { name: /Confirmă marcajul #1/i })).toBeDisabled();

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
  if (wasCollapsed) await toggle.click();
}

for (const viewport of [{ width: 390, height: 844 }, { width: 740, height: 360 }]) {
  test(`authenticated players can drag and pinch the map at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    const assertNoBrowserFailures = monitorBrowserFailures(page);
    const map = await startAuthenticatedRound(page, viewport);
    const mapBounds = (await map.boundingBox())!;
    const x = Math.round(mapBounds.x + mapBounds.width / 2);
    const y = Math.round(mapBounds.y + mapBounds.height / 2);
    const mapPane = map.locator(".leaflet-map-pane");
    const paneBeforeDrag = await mapPane.getAttribute("style");
    const cdp = await page.context().newCDPSession(page);

    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x, y }],
    });
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: x + 42, y: y - 28 }],
    });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });

    await expect.poll(() => mapPane.getAttribute("style")).not.toBe(paneBeforeDrag);
    await expect(map.locator(".custom-pin-selected")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Confirmă marcajul #1/i })).toBeDisabled();

    const zoomBeforePinch = Number(await map.getAttribute("data-map-zoom"));
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: x - 32, y }, { x: x + 32, y }],
    });
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: x - 68, y }, { x: x + 68, y }],
    });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });

    await expect.poll(async () => Number(await map.getAttribute("data-map-zoom"))).toBeGreaterThan(zoomBeforePinch);
    await expect(map.locator(".custom-pin-selected")).toHaveCount(0);
    await cdp.detach();
    assertNoBrowserFailures();
  });
}

test("authenticated narrow-screen pinch stays usable at both map zoom limits", async ({ page }) => {
  const assertNoBrowserFailures = monitorBrowserFailures(page);
  const map = await startAuthenticatedRound(page, { width: 320, height: 568 });
  // The introductory hint covers the map while ZAPI is hiding.
  const intro = page.getByRole("heading", { name: "ZAPI se ascunde! Ascultă indiciul:", exact: true });
  await expect(intro).toBeHidden({ timeout: 20_000 });
  await expect(page.getByRole("button", { name: /marcaj.*hartă/i })).toBeVisible({ timeout: 20_000 });
  const minZoom = Number(await map.getAttribute("data-map-min-zoom"));
  const maxZoom = Number(await map.getAttribute("data-map-max-zoom"));
  expect(Number.isFinite(minZoom)).toBe(true);
  expect(Number.isFinite(maxZoom)).toBe(true);
  expect(minZoom).toBe(2);
  expect(maxZoom).toBe(19);
  const readZoom = async () => {
    const value = await map.getAttribute("data-map-zoom");
    expect(value).not.toBeNull();
    const zoom = Number(value);
    expect(Number.isFinite(zoom)).toBe(true);
    expect(zoom).toBeGreaterThanOrEqual(minZoom);
    expect(zoom).toBeLessThanOrEqual(maxZoom);
    return zoom;
  };
  const cdp = await page.context().newCDPSession(page);

  // A fourfold change in finger distance moves two zoom levels. Keep both
  // fingers inside even the narrow map, and let Leaflet process each move.
  async function pinch(direction: "in" | "out") {
    const before = await readZoom();
    const bounds = (await map.boundingBox())!;
    const x = Math.round(bounds.x + bounds.width / 2);
    const y = Math.round(bounds.y + bounds.height / 2);
    const start = direction === "in" ? 16 : 64;
    const end = direction === "in" ? 64 : 16;
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: x - start, y }, { x: x + start, y }],
    });
    for (const distance of [(start + end) / 2, end]) {
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchMove",
        touchPoints: [{ x: x - distance, y }, { x: x + distance, y }],
      });
      await page.evaluate(() => new Promise<void>(resolve =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ));
    }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    // At a clamped limit the exposed zoom may already equal the target, so
    // polling alone could start the next gesture before the snap animation ends.
    await page.waitForTimeout(350);
    const expected = Math.max(minZoom, Math.min(maxZoom, before + (direction === "in" ? 2 : -2)));
    await expect.poll(readZoom).toBe(expected);
  }

  try {
    const maxGestures = Math.ceil((maxZoom - minZoom) / 2) + 1;
    // First leave the minimum if the round started at world zoom, so reaching
    // both limits is exercised through repeated gestures, not initial state.
    await pinch("in");
    await pinch("in");
    for (let i = 0; i < maxGestures && await readZoom() > minZoom; i++) await pinch("out");
    expect(await readZoom()).toBe(minZoom);
    // Continue past each boundary more than once; neither repeated clamping nor
    // lifting both fingers should leave the next, reversed gesture stuck.
    await pinch("out");
    await pinch("out");
    await pinch("in");
    expect(await readZoom()).toBeGreaterThan(minZoom);

    for (let i = 0; i < maxGestures && await readZoom() < maxZoom; i++) await pinch("in");
    expect(await readZoom()).toBe(maxZoom);
    await pinch("in");
    await pinch("in");
    await pinch("out");
    expect(await readZoom()).toBeLessThan(maxZoom);
    await expect(map.locator(".custom-pin-selected")).toHaveCount(0);
    assertNoBrowserFailures();
  } finally {
    await cdp.detach();
  }
});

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
  await expect(page.getByRole("button", { name: "Runda Următoare", exact: true })).toHaveCount(0);
  await placeAndConfirmPin(page, 2);
  await expect(page.getByRole("button", { name: "Runda Următoare", exact: true })).toBeVisible();
  assertNoBrowserFailures();
});

test("authenticated game controls stay accessible on compact desktop landscape", async ({ page }) => {
  const viewport = { width: 844, height: 390 };
  const assertNoBrowserFailures = monitorBrowserFailures(page);
  const map = await startAuthenticatedRound(page, viewport);

  expect(await page.evaluate(() => window.matchMedia("(orientation: landscape)").matches)).toBe(true);
  const assertFullyVisible = async (locator: Locator, description: string) => {
    await expect(locator, description).toBeVisible();
    await expect(locator, description).toBeInViewport({ ratio: 1 });
    const bounds = await locator.boundingBox();
    expect(bounds, `${description} must have visible bounds`).not.toBeNull();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(viewport.width);
    expect(bounds!.y).toBeGreaterThanOrEqual(0);
    expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(viewport.height);
  };

  await assertFullyVisible(map, "The game map");
  const mapBounds = (await map.boundingBox())!;
  expect(mapBounds.width).toBeGreaterThanOrEqual(300);

  const placePin = page.getByRole("button", { name: /marcaj.*hartă/i });
  const confirmPin = page.getByRole("button", { name: /Confirmă marcajul #1/i });

  const assertActionReachable = async (locator: Locator, description: string) => {
    await expect(locator, description).toBeVisible();
    await locator.scrollIntoViewIfNeeded();
    const bounds = await locator.boundingBox();
    expect(bounds, `${description} must have visible bounds`).not.toBeNull();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(viewport.width);
    const centerY = bounds!.y + bounds!.height / 2;
    expect(centerY, `${description} must be reachable in the viewport`).toBeGreaterThanOrEqual(0);
    expect(centerY, `${description} must be reachable in the viewport`).toBeLessThanOrEqual(viewport.height);
  };

  // Pin actions remain reachable through the vertically scrollable sidebar;
  // verify their targets without introducing horizontal scrolling.
  await assertActionReachable(placePin, "Place pin");
  await assertActionReachable(confirmPin, "Confirm pin");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
  expect(await page.evaluate(() => window.scrollX)).toBe(0);

  await placeAndConfirmPin(page);

  const nextRound = page.locator("main").getByRole("button", { name: "Runda Următoare", exact: true });
  await assertActionReachable(nextRound, "Next round");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
  expect(await page.evaluate(() => window.scrollX)).toBe(0);
  assertNoBrowserFailures();
});

async function placeAndConfirmPin(page: Page, firstPin = 1) {
  const placePin = page.getByRole("button", { name: /marcaj.*hartă/i });
  await expect(placePin).toBeVisible({ timeout: 20_000 });
  for (let pin = firstPin; pin <= 3; pin++) {
    await expect(page.getByRole("button", { name: "Runda Următoare", exact: true })).toHaveCount(0);
    await placePin.click();
    const confirmPin = page.getByRole("button", { name: new RegExp(`Confirmă marcajul #${pin}`, "i") });
    await expect(confirmPin).toBeEnabled();
    await confirmPin.click();
    if (await page.getByRole("button", { name: "Runda Următoare", exact: true }).isVisible()) break;
  }
  await expect(page.getByRole("button", { name: "Runda Următoare" })).toBeVisible({ timeout: 20_000 });
}

test("six authenticated seekers can pin without the answer and see the common server reveal @subdirectory", async ({ browser }) => {
  test.setTimeout(120_000);
  const contexts = await Promise.all(Array.from({ length: 6 }, () => browser.newContext({
    viewport: { width: 1280, height: 900 },
  })));
  try {
    const pages: Page[] = [];
    const checks: Array<() => void> = [];
    let roomId = "";
    for (let i = 0; i < contexts.length; i++) {
      const context = contexts[i];
      const page = await context.newPage();
      checks.push(monitorBrowserFailures(page));
      await stubOptionalDependencies(page);
      await page.goto(betaUrl());
      await page.locator("#password").fill(betaPassword!);
      await page.getByRole("button", { name: "Enter game", exact: true }).click();
      await expect(page.getByRole("combobox").first()).toBeVisible();
      const id = `player_browser${i}`;
      await context.addInitScript((playerId) => {
        sessionStorage.setItem("babelseeker-preview:geoseeker_player_id", playerId);
        localStorage.setItem("babelseeker-preview:babel_seeker_lang", "ro");
      }, id);
      const response = await context.request.post(`${betaUrl()}api/rooms/${i === 0 ? "create" : "join"}`, {
        data: { roomId, playerId: id, playerName: `Browser ${i}`, mode: "open_party", maxPlayers: 6 },
      });
      expect(response.ok(), `Player ${i} room membership: HTTP ${response.status()}`).toBe(true);
      const snapshot = (await response.json()).room;
      roomId = snapshot.roomId;
      expect(snapshot.hiderLocation).toBeNull();
      await page.goto(`${betaUrl()}?room=${roomId}&lang=ro`);
      pages.push(page);
    }
    const started = await contexts[0].request.post(`${betaUrl()}api/rooms/start`, { data: { roomId } });
    expect(started.ok()).toBe(true);
    expect((await started.json()).room.hiderLocation).toBeNull();
    await Promise.all(pages.map(page => expect(page.locator(".leaflet-container").first()).toBeVisible()));

    // Exercise the real React pin handler, not a browser-mocked guess response.
    const host = pages[0];
    for (let pin = 1; pin <= 3; pin++) {
      const place = host.getByRole("button", { name: /marcaj.*hartă/i }).first();
      await expect(place).toBeVisible({ timeout: 20_000 });
      await place.click();
      const confirm = host.getByRole("button", { name: new RegExp(`Confirmă marcajul #${pin}`, "i") }).first();
      await expect(confirm).toBeEnabled();
      const pending = host.waitForResponse(r => r.url().endsWith("/api/rooms/guess") && r.request().method() === "POST");
      await confirm.click();
      const response = await pending;
      expect(response.ok()).toBe(true);
      const room = (await response.json()).room;
      expect(room.status).toBe("seeking");
      expect(room.hiderLocation).toBeNull();
      expect(room.players.player_browser0.guesses).toHaveLength(pin);
      expect(room.players.player_browser0.guesses.at(-1).distance).toBeUndefined();
    }
    await expect(host.getByRole("button", { name: "Runda Următoare", exact: true })).toHaveCount(0);
    for (let i = 1; i < contexts.length; i++) {
      for (let pin = 0; pin < 3; pin++) {
        const response = await contexts[i].request.post(`${betaUrl()}api/rooms/guess`, {
          data: { roomId, round: 1, lat: i * 5, lng: pin * 5 },
        });
        expect(response.ok()).toBe(true);
      }
    }
    const revealed = (await (await contexts[0].request.get(`${betaUrl()}api/rooms/${roomId}`)).json()).room;
    expect(revealed.status).toBe("finished");
    expect(revealed.hiderLocation).not.toBeNull();
    await expect(host.getByTestId("round-location-reveal")).toBeVisible({ timeout: 15_000 });
    // The JSX locale layer may normalize catalogue place labels, so compare
    // the rendered reveal across seekers rather than a raw server spelling.
    const locationLabel = await host.getByTestId("round-location-reveal").innerText();
    await Promise.all(pages.map(async page => {
      await expect(page.getByRole("button", { name: "Runda Următoare", exact: true }).first()).toBeVisible({ timeout: 15_000 });
      await expect(page.getByTestId("round-location-reveal")).toHaveText(locationLabel);
    }));
    const wallet = await host.evaluate(() => localStorage.getItem("babel_seeker_score_wallet"));
    await host.reload();
    await expect(host.getByRole("button", { name: "Runda Următoare", exact: true }).first()).toBeVisible();
    expect(await host.evaluate(() => localStorage.getItem("babel_seeker_score_wallet"))).toBe(wallet);
    for (const check of checks) check();
  } finally {
    await Promise.all(contexts.map(context => context.close()));
  }
});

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
  const openingHint = page.getByRole("heading", { name: "ZAPI se ascunde! Ascultă indiciul:", exact: true });
  await expect(openingHint).toBeVisible({ timeout: 20_000 });
  await expect(openingHint).toBeHidden({ timeout: 20_000 });

  return page.locator(".leaflet-container").first();
}

test("startup catalog failure can be retried in the selected language without reloading", async ({ page }) => {
  test.setTimeout(30_000);
  await page.setViewportSize({ width: 390, height: 844 });

  let catalogRequests = 0;
  await page.route("**/locales/fr.json", async route => {
    catalogRequests += 1;
    if (catalogRequests < 3) {
      await route.fulfill({ status: 503, contentType: "application/json", body: "{}" });
      return;
    }
    await route.continue();
  });

  await page.goto(betaUrl());
  await page.locator("#password").fill(betaPassword!);
  await page.getByRole("button", { name: "Enter game", exact: true }).click();
  await expect(page.getByRole("combobox").first()).toBeVisible();
  await page.goto(`${betaUrl()}?lang=fr`);

  const startupError = page.getByRole("alert");
  await expect(startupError).toContainText("Impossible de télécharger la langue sélectionnée");
  const documentStartedAt = await page.evaluate(() => performance.timeOrigin);

  const retry = page.getByRole("button", { name: "Réessayer le téléchargement" });
  await retry.click();
  await expect(retry).toBeEnabled();
  await expect(startupError).toBeVisible();

  await retry.click();
  await expect(page.getByRole("combobox").first()).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "fr-FR");
  expect(catalogRequests).toBe(3);
  expect(await page.evaluate(() => performance.timeOrigin)).toBe(documentStartedAt);
});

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

test("the latest language choice wins when an earlier catalog download finishes last", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await stubOptionalDependencies(page);
  await page.goto(appUrl);
  await page.locator("#password").fill(betaPassword!);
  await page.getByRole("button", { name: "Enter game", exact: true }).click();
  await expect(page.getByRole("combobox").first()).toBeVisible();
  await page.getByRole("combobox").first().selectOption("ro");
  await page.getByRole("button", { name: "Intră în Joc" }).click();
  await expect(page.getByTestId("game-start-button").first()).toBeVisible();
  const languageSelector = page.locator("select[aria-label]").first();

  let releaseFrenchCatalog!: () => void;
  const frenchCatalogPaused = new Promise<void>(resolve => {
    releaseFrenchCatalog = resolve;
  });
  let markFrenchRequestSeen!: () => void;
  const frenchRequestSeen = new Promise<void>(resolve => {
    markFrenchRequestSeen = resolve;
  });
  await page.route("**/locales/fr.json", async route => {
    markFrenchRequestSeen();
    await frenchCatalogPaused;
    await route.continue();
  });

  const frenchResponse = page.waitForResponse(response =>
    response.url().endsWith("/locales/fr.json") && response.request().method() === "GET");
  await languageSelector.selectOption("fr");
  await frenchRequestSeen;

  await languageSelector.selectOption("hu");
  await expect(page.locator("html")).toHaveAttribute("lang", "hu-HU");
  await expect(languageSelector).toHaveValue("hu");
  expect(await page.evaluate(() => localStorage.getItem("babel_seeker_lang"))).toBe("hu");

  releaseFrenchCatalog();
  await frenchResponse;

  await expect(page.locator("html")).toHaveAttribute("lang", "hu-HU");
  await expect(languageSelector).toHaveValue("hu");
  expect(await page.evaluate(() => localStorage.getItem("babel_seeker_lang"))).toBe("hu");
  await expect(page.getByTestId("game-start-button").first()).toBeVisible();
});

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

test("the tester gate has no fairy and keeps controls usable after live RTL language changes", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
  await page.clock.pauseAt(new Date("2026-01-01T00:00:00Z"));
  await page.setViewportSize({ width: 390, height: 1200 });
  await page.goto(betaUrl());
  for (const code of ["ar", "he", "hu"] as const) {
    await page.locator("#language").selectOption(code);
    await expectGateLanguage(page, code);
    await page.clock.runFor(11200);
    await expect(page.locator(".beta-zapi-flight,.beta-zapi-art,.beta-zapi-rest,.beta-zapi-dust")).toHaveCount(0);
    await page.locator("#password").fill("still-editable");
    await expect(page.locator("#password")).toHaveValue("still-editable");
    await page.setViewportSize({ width: 320, height: 568 });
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
    await expect(page.locator(".beta-zapi-art")).toHaveCount(0);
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

test("reduced motion leaves beta controls static and usable", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(appUrl);
  await expect(page.locator(".beta-zapi-art,.beta-zapi-flight,.beta-zapi-rest")).toHaveCount(0);
  await page.getByRole("combobox").selectOption("ro");
  await expectGateLanguage(page, "ro");
  await expect(page.getByRole("combobox")).toHaveValue("ro");
  await page.locator("#password").fill("still-usable");
  await expect(page.locator("#password")).toHaveValue("still-usable");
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
