import assert from "node:assert/strict";
import test from "node:test";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import express from "express";
import { mountBetaAccess } from "./beta-access";
import { PostgresBetaSessionStore, type BetaSession, type BetaSessionStore } from "./beta-session-store";
import { BETA_MESSAGES, betaDirection } from "./beta-messages";
import { createHash } from "node:crypto";
import { Pool } from "pg";

const TEST_SESSION_SECRET = "local-test-session-secret-long-enough-for-signing";

function memorySessionStore(maxRevokedSessions = 10_000): BetaSessionStore {
  let epoch = "1";
  const revoked = new Map<string, { epoch: string; expires: number }>();
  return {
    currentEpoch: async () => epoch,
    isValid: async session => session.epoch === epoch &&
      !(revoked.get(session.nonce)?.epoch === epoch && (revoked.get(session.nonce)?.expires ?? 0) > Date.now()),
    revoke: async session => {
      if (session.epoch !== epoch) return;
      const inferredNow = session.expires - 8 * 60 * 60 * 1000;
      for (const [nonce, value] of revoked) {
        if (value.expires <= inferredNow || value.epoch !== epoch) revoked.delete(nonce);
      }
      if (revoked.size >= maxRevokedSessions) {
        epoch = String(BigInt(epoch) + 1n);
        revoked.clear();
        return;
      }
      revoked.set(session.nonce, { epoch, expires: session.expires });
    },
    assertReady: async () => undefined,
  };
}

async function fixture(
  base = "/",
  maxRevokedSessions = 10_000,
  lockoutMs = 600_000,
  sessionStore: BetaSessionStore = memorySessionStore(maxRevokedSessions),
) {
  const app = express();
  let clock = Date.now();
  mountBetaAccess(app, {
    password: "local-test-password-only", sessionSecret: TEST_SESSION_SECRET, sessionStore,
    base, secureCookies: true, lockoutMs, now: () => clock,
  });
  app.get("/api/rooms", (_req, res) => res.json({ rooms: [] }));
  app.get("/assets/test.js", (_req, res) => res.send("game-bundle"));
  app.get("/audio/intro.wav", (_req, res) => res.send("recording"));
  app.get("/", (_req, res) => res.send("game"));
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("No test server");
  const url = `http://127.0.0.1:${address.port}`;
  return {
    get: (path: string, cookie = "") => fetch(`${url}${path}`, { headers: { cookie, "Accept-Language": "ro-RO,ar;q=0.9" } }),
    login: (password: string, lang?: string | string[], cookie = "") => fetch(`${url}${base}beta/login`, {
      method: "POST", redirect: "manual",
      headers: { "Content-Type": "application/x-www-form-urlencoded", cookie },
      body: new URLSearchParams([["password", password], ...(lang === undefined ? [] :
        (Array.isArray(lang) ? lang : [lang]).map(value => ["lang", value]))]),
    }),
    logout: (cookie: string) => fetch(`${url}${base}beta/logout`, {
      method: "POST", redirect: "manual", headers: { cookie },
    }),
    expire: () => { clock += 8 * 60 * 60 * 1000 + 1; },
    advance: (ms: number) => { clock += ms; },
    close: () => new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve())),
  };
}

test("beta denies the game, API, media and source paths before login", async () => {
  const f = await fixture();
  try {
    const login = await f.get("/");
    assert.equal(login.status, 200);
    assert.match(await login.text(), /Private playtest/);
    for (const path of ["/api/rooms", "/assets/test.js", "/audio/intro.wav", "/locales/he.json", "/server.ts", "/.env", "/src/App.tsx"]) {
      assert.equal((await f.get(path)).status, 401);
    }
    assert.equal((await f.get("/healthz")).status, 200);
    const rejectedLogin = await f.login("wrong");
    assert.equal(rejectedLogin.status, 401);
    assert.match(await rejectedLogin.text(), /Incorrect password/);
    assert.equal(rejectedLogin.headers.has("set-cookie"), false);
  } finally { await f.close(); }
});

test("six separate beta sessions work; cookies are secure and tampering/expiry is rejected", async () => {
  const f = await fixture();
  try {
    const cookies: string[] = [];
    for (let player = 0; player < 6; player++) {
      const login = await f.login("local-test-password-only");
      assert.equal(login.status, 303);
      const header = login.headers.get("set-cookie")!;
      assert.match(header, /HttpOnly/);
      assert.match(header, /Secure/);
      assert.match(header, /SameSite=Lax/);
      cookies.push(header.split(";")[0]);
    }
    assert.equal(new Set(cookies).size, 6);
    for (const cookie of cookies) {
      assert.equal((await f.get("/api/rooms", cookie)).status, 200);
      assert.equal((await f.get("/assets/test.js", cookie)).status, 200);
      assert.equal((await f.get("/audio/intro.wav", cookie)).status, 200);
    }
    assert.equal((await f.get("/api/rooms", cookies[0] + "tampered")).status, 401);
    f.expire();
    assert.equal((await f.get("/api/rooms", cookies[0])).status, 401);
    const expiredGame = await f.get("/");
    assert.equal(expiredGame.status, 200);
    assert.match(await expiredGame.text(), /Private playtest/);
    assert.equal((await f.get("/assets/test.js", cookies[0])).status, 401);
  } finally { await f.close(); }
});

test("beta logout revokes a copied cookie for APIs and the game", async () => {
  const f = await fixture();
  try {
    const login = await f.login("local-test-password-only");
    assert.equal(login.status, 303);
    const cookie = login.headers.get("set-cookie")!.split(";")[0];
    assert.equal((await f.get("/api/rooms", cookie)).status, 200);
    assert.equal((await f.get("/", cookie)).status, 200);

    const logout = await f.logout(cookie);
    assert.equal(logout.status, 303);
    assert.match(logout.headers.get("set-cookie") || "", /Expires=Thu, 01 Jan 1970 00:00:00 GMT/);
    assert.equal((await f.get("/api/rooms")).status, 401);
    assert.equal((await f.get("/api/rooms", cookie)).status, 401);
    assert.equal((await f.get("/assets/test.js", cookie)).status, 401);
    const game = await f.get("/");
    assert.equal(game.status, 200);
    assert.match(await game.text(), /Private playtest/);
    const replayedGame = await f.get("/", cookie);
    assert.equal(replayedGame.status, 200);
    assert.match(await replayedGame.text(), /Private playtest/);
  } finally { await f.close(); }
});

test("two beta instances share authentication and enforce logout revocation across APIs and pages", async () => {
  const sessionStore = memorySessionStore();
  const first = await fixture("/", 10_000, 600_000, sessionStore);
  const second = await fixture("/", 10_000, 600_000, sessionStore);
  try {
    const login = await first.login("local-test-password-only");
    assert.equal(login.status, 303);
    const cookie = login.headers.get("set-cookie")!.split(";")[0];

    assert.equal((await second.get("/api/rooms", cookie)).status, 200);
    assert.equal((await second.get("/", cookie)).status, 200);

    assert.equal((await first.logout(cookie)).status, 303);
    assert.equal((await second.get("/api/rooms", cookie)).status, 401);
    assert.equal((await second.get("/assets/test.js", cookie)).status, 401);
    const replayedPage = await second.get("/", cookie);
    assert.equal(replayedPage.status, 200);
    assert.match(await replayedPage.text(), /Private playtest/);
  } finally {
    await Promise.all([first.close(), second.close()]);
  }
});

test("beta denies access when shared session storage is unavailable", async () => {
  const memoryStore = memorySessionStore();
  let unavailable = false;
  const store: BetaSessionStore = {
    currentEpoch: () => unavailable ? Promise.reject(new Error("database unavailable")) : memoryStore.currentEpoch(),
    isValid: session => unavailable ? Promise.reject(new Error("database unavailable")) : memoryStore.isValid(session),
    revoke: session => unavailable ? Promise.reject(new Error("database unavailable")) : memoryStore.revoke(session),
    assertReady: () => memoryStore.assertReady(),
  };
  const f = await fixture("/", 10_000, 600_000, store);
  try {
    const login = await f.login("local-test-password-only");
    assert.equal(login.status, 303);
    const cookie = login.headers.get("set-cookie")!.split(";")[0];

    unavailable = true;
    assert.equal((await f.get("/api/rooms", cookie)).status, 503);
    assert.equal((await f.get("/", cookie)).status, 503);
    const logout = await f.logout(cookie);
    assert.equal(logout.status, 503);
    assert.match(logout.headers.get("set-cookie") || "", /Expires=Thu, 01 Jan 1970 00:00:00 GMT/);
  } finally {
    await f.close();
  }
});

test("session startup seeds missing singleton data without resetting an existing epoch", async () => {
  let epoch: string | undefined;
  const pool = {
    async query(sql: string) {
      if (sql.startsWith("INSERT INTO beta_session_state")) {
        epoch ??= "1";
        return { rows: [] };
      }
      if (sql.startsWith("SELECT epoch")) return { rows: epoch ? [{ epoch }] : [] };
      if (sql.startsWith("SELECT count(*)")) return { rows: [{ count: "0" }] };
      throw new Error("Unexpected startup query");
    },
  };
  const store = new PostgresBetaSessionStore(pool as unknown as Pool);
  await store.assertReady();
  assert.equal(epoch, "1");
  epoch = "42";
  await store.assertReady();
  assert.equal(epoch, "42");
});

test("PostgreSQL-backed beta sessions share login and logout across two server instances", {
  skip: !process.env.DATABASE_URL,
}, async () => {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 4 });
  const store = new PostgresBetaSessionStore(pool);
  const first = await fixture("/", 10_000, 600_000, store);
  const second = await fixture("/", 10_000, 600_000, store);
  let nonce: string | undefined;
  try {
    await store.assertReady();
    const login = await first.login("local-test-password-only");
    assert.equal(login.status, 303);
    const cookie = login.headers.get("set-cookie")!.split(";")[0];
    nonce = cookie.split("=")[1]?.split(".")[1];

    assert.equal((await second.get("/api/rooms", cookie)).status, 200);
    assert.equal((await second.get("/", cookie)).status, 200);
    assert.equal((await first.logout(cookie)).status, 303);
    assert.equal((await second.get("/api/rooms", cookie)).status, 401);
    const replayedPage = await second.get("/", cookie);
    assert.equal(replayedPage.status, 200);
    assert.match(await replayedPage.text(), /Private playtest/);
  } finally {
    await Promise.all([first.close(), second.close()]);
    if (nonce) await pool.query("DELETE FROM beta_session_revocations WHERE nonce = $1", [nonce]);
    await pool.end();
  }
});

test("expired revocations are pruned before the bounded revocation store fills", async () => {
  const f = await fixture("/", 1);
  try {
    const firstLogin = await f.login("local-test-password-only");
    const firstCookie = firstLogin.headers.get("set-cookie")!.split(";")[0];
    assert.equal((await f.logout(firstCookie)).status, 303);

    f.expire();
    const activeLogin = await f.login("local-test-password-only");
    const activeCookie = activeLogin.headers.get("set-cookie")!.split(";")[0];
    const logoutLogin = await f.login("local-test-password-only");
    const logoutCookie = logoutLogin.headers.get("set-cookie")!.split(";")[0];
    assert.equal((await f.logout(logoutCookie)).status, 303);

    // Pruning the expired first revocation preserves other currently valid sessions
    // instead of rotating the signing key at the configured memory limit.
    assert.equal((await f.get("/api/rooms", activeCookie)).status, 200);
    assert.equal((await f.get("/api/rooms", logoutCookie)).status, 401);
  } finally { await f.close(); }
});

test("revocation store overflow invalidates outstanding sessions instead of growing", async () => {
  const f = await fixture("/", 1);
  try {
    const firstLogin = await f.login("local-test-password-only");
    const firstCookie = firstLogin.headers.get("set-cookie")!.split(";")[0];
    assert.equal((await f.logout(firstCookie)).status, 303);

    const secondLogin = await f.login("local-test-password-only");
    const secondCookie = secondLogin.headers.get("set-cookie")!.split(";")[0];
    assert.equal((await f.get("/api/rooms", secondCookie)).status, 200);
    assert.equal((await f.logout(secondCookie)).status, 303);

    // Capacity pressure invalidates outstanding sessions rather than dropping
    // a revocation or allowing the in-memory store to grow without a bound.
    assert.equal((await f.get("/api/rooms", firstCookie)).status, 401);
    assert.equal((await f.get("/api/rooms", secondCookie)).status, 401);
    const freshLogin = await f.login("local-test-password-only");
    const freshCookie = freshLogin.headers.get("set-cookie")!.split(";")[0];
    assert.equal((await f.get("/api/rooms", freshCookie)).status, 200);
  } finally { await f.close(); }
});

test("first visit ignores browser language and uses only English messages", async () => {
  const f = await fixture();
  try {
    const response = await f.get("/");
    const html = await response.text();
    assert.match(html, /<html lang="en" dir="ltr">/);
    assert.match(html, /value="en"[^>]* selected>English/);
    assert.match(html, /<title>BabelSeeker — Private playtest<\/title>/);
    for (const field of ["instructions", "password", "enter", "note", "language", "apply"] as const) {
      assert.ok(html.includes(BETA_MESSAGES.en[field]));
    }
    assert.doesNotMatch(html.replace(/<script>[\s\S]*?<\/script>/g, ""), /Introdu parola|Test privat|<link|\/assets\/|\/src\//);
    assert.match(response.headers.get("content-security-policy")!, /default-src 'none'/);
    assert.equal(response.headers.get("cache-control"), "no-store");
  } finally { await f.close(); }
});

test("small beta catalog exactly matches the game's native language options", async () => {
  const source = await readFile(new URL("../src/i18n.ts", import.meta.url), "utf8");
  const options = [...source.matchAll(/\{ code: '([^']+)', flag: '[^']+', nativeName: '([^']+)'/g)]
    .map(([, code, name]) => [code, name]);
  assert.equal(options.length, 24);
  assert.deepEqual(Object.fromEntries(options), Object.fromEntries(
    Object.entries(BETA_MESSAGES).map(([code, text]) => [code, text.nativeName])));
  for (const [code, text] of Object.entries(BETA_MESSAGES)) {
    assert.equal(Object.keys(text).length, 11, code);
    assert.ok(Object.values(text).every(value => typeof value === "string" && value.trim().length > 0), code);
  }
});

test("the gate has no fairy and allows only its exact language controller", async () => {
  const f = await fixture();
  try {
    const response = await f.get("/");
    const html = await response.text();
    const csp = response.headers.get("content-security-policy")!;
    assert.match(csp, /default-src 'none'/);
    assert.match(csp, /img-src data:/);
    assert.doesNotMatch(csp, /https:|img-src 'self'|script-src 'unsafe-inline'|script-src 'self'|unsafe-eval/);
    const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
    assert.equal(scripts.length, 1);
    const hashes = scripts.map(([, script]) => `'sha256-${createHash("sha256").update(script).digest("base64")}'`);
    assert.ok(csp.includes(`script-src ${hashes.reverse().join(" ")};`));
    assert.ok(csp.includes("script-src-attr 'none'"));
    assert.doesNotMatch(scripts[0][1], /#password|name="password"|fetch\(|XMLHttpRequest|localStorage|sessionStorage|sendBeacon|innerHTML|\.submit\(/);
    assert.doesNotMatch(html, /<script src=|href="\/src\/|src="\/assets\//);
    assert.doesNotMatch(html, /beta-zapi|beta-wand|beta-contact|<svg|data:image/);
    assert.ok(Buffer.byteLength(html) < 65_000, "Only the small beta catalog and illustration may be embedded");
    for (const path of ["/preview/beta-zapi-controller.js", "/preview/beta-zapi.ts", "/preview/beta-zapi-fairy.jpg", "/src/assets/images/zapi_storybook_fairy_1792622730957.jpg"]) {
      assert.equal((await f.get(path)).status, 401);
    }
  } finally { await f.close(); }
});

for (const language of Object.keys(BETA_MESSAGES) as (keyof typeof BETA_MESSAGES)[]) {
  test(`beta renders complete ${language} messages, persists preference and translates 401/429`, async () => {
    const f = await fixture();
    const text = BETA_MESSAGES[language];
    try {
      const response = await f.get(`/?lang=${language}`);
      const html = await response.text();
      assert.match(html, new RegExp(`<html lang="${language}" dir="${betaDirection(language)}">`));
      assert.equal((html.match(/<option /g) || []).length, 24);
      for (const key of ["title", "instructions", "password", "enter", "note", "language", "apply"] as const) {
        assert.ok(html.includes(text[key]), `${language}: ${key}`);
      }
      const header = response.headers.get("set-cookie")!;
      assert.match(header, new RegExp(`^babelseeker_beta_language=${language};`));
      assert.match(header, /Path=\/;/);
      assert.match(header, /Secure/);
      assert.match(header, /SameSite=Lax/);
      assert.doesNotMatch(header, /HttpOnly/);
      const cookie = header.split(";")[0];
      assert.match(await (await f.get("/", cookie)).text(), new RegExp(`lang="${language}"`));
      const failed = await f.login("wrong", language, cookie);
      assert.equal(failed.status, 401);
      const failedHtml = await failed.text();
      assert.ok(failedHtml.includes(text.incorrect));
      assert.ok(failedHtml.includes(`name="lang" value="${language}"`));
      assert.match(failed.headers.get("set-cookie")!, new RegExp(`^${cookie};`));
      // Missing form language uses the saved preference too.
      for (let n = 1; n < 12; n++) assert.equal((await f.login("wrong", undefined, cookie)).status, 401);
      const blocked = await f.login("wrong", undefined, cookie);
      assert.equal(blocked.status, 429);
      assert.equal(blocked.headers.get("retry-after"), "600");
      assert.equal(blocked.headers.get("cache-control"), "no-store");
      assert.match(blocked.headers.get("content-security-policy")!, /default-src 'none'/);
      const blockedHtml = await blocked.text();
      assert.ok(blockedHtml.includes(text.throttled));
      assert.ok(blockedHtml.includes(text.waitTime.replace("{seconds}", "600")));
      assert.doesNotMatch(blockedHtml, /wrong/);
      assert.ok(blockedHtml.includes(`name="lang" value="${language}"`));
          assert.equal((blockedHtml.match(/<script>/g) || []).length, 1);
      assert.equal((await f.get("/assets/test.js", cookie)).status, 401);
      assert.equal((await f.get("/api/rooms", cookie)).status, 401);
    } finally { await f.close(); }
  });
}

test("invalid, repeated or hostile language input safely falls back to English", async () => {
  const f = await fixture();
  try {
    for (const query of ["lang=", "lang=xx", "lang=__proto__", "lang=constructor", "lang=ro&lang=ar",
      "lang=%3Cscript%3Ealert(1)%3C%2Fscript%3E"]) {
      const response = await f.get(`/?${query}`, "babelseeker_beta_language=fr");
      const html = await response.text();
      assert.match(html, /<html lang="en" dir="ltr">/);
      assert.equal((html.match(/<script>/g) || []).length, 1);
    }
    for (const cookie of ["", "babelseeker_beta_language=xx", "babelseeker_beta_language=%E0%A4",
      "babelseeker_beta_language=__proto__"]) {
      assert.match(await (await f.get("/", cookie)).text(), /<html lang="en"/);
    }
    for (const lang of ["xx", "", "__proto__", ["ro", "ar"]]) {
      const failed = await f.login("wrong", lang, "babelseeker_beta_language=fr");
      assert.equal(failed.status, 401);
      assert.match(await failed.text(), /<html lang="en"/);
    }
  } finally { await f.close(); }
});

test("language preference uses the application base and cannot authenticate a tester", async () => {
  const f = await fixture("/play/");
  try {
    const response = await f.get("/play/?lang=he");
    assert.match(response.headers.get("set-cookie")!, /Path=\/play\//);
    const html = await response.text();
    assert.match(html, /method="get" action="\/play\/"/);
    assert.match(html, /method="post" action="\/play\/beta\/login"/);
    const cookie = response.headers.get("set-cookie")!.split(";")[0];
    const failed = await f.login("wrong", "he", cookie);
    assert.equal(failed.status, 401);
    assert.ok((await failed.text()).includes(BETA_MESSAGES.he.incorrect));
    for (const path of ["/play/assets/test.js", "/play/audio/intro.wav", "/play/api/rooms", "/src/i18n.ts"]) {
      assert.equal((await f.get(path, cookie)).status, 401);
    }
    const login = await f.login("local-test-password-only", "he", cookie);
    assert.equal(login.status, 303);
    assert.equal(login.headers.get("location"), "/play/");
    assert.equal(login.headers.getSetCookie().length, 2);
    assert.ok(login.headers.getSetCookie().some(value => value.startsWith("babelseeker_beta=") && value.includes("HttpOnly")));
  } finally { await f.close(); }
});

test("repeated wrong passwords are throttled and missing/short passwords fail closed", async () => {
  const f = await fixture();
  try {
    for (let n = 0; n < 12; n++) assert.equal((await f.login("wrong")).status, 401);
    const blocked = await f.login("wrong");
    assert.equal(blocked.status, 429);
    assert.equal(blocked.headers.get("retry-after"), "600");
    assert.throws(() => mountBetaAccess(express(), {
      password: "", sessionSecret: TEST_SESSION_SECRET, sessionStore: memorySessionStore(),
      base: "/", secureCookies: true,
    }), /12 characters/);
    assert.throws(() => mountBetaAccess(express(), {
      password: "local-test-password-only", sessionSecret: "too-short", sessionStore: memorySessionStore(),
      base: "/", secureCookies: true,
    }), /SESSION_SECRET/);
  } finally { await f.close(); }
});

test("retry-after decreases with time and a correct password works after the lockout", async () => {
  const f = await fixture("/", undefined, 4_000);
  try {
    for (let n = 0; n < 12; n++) assert.equal((await f.login("wrong-secret")).status, 401);
    const firstBlocked = await f.login("wrong-secret");
    assert.equal(firstBlocked.status, 429);
    assert.equal(firstBlocked.headers.get("retry-after"), "4");
    assert.match(await firstBlocked.text(), /4 seconds/);

    f.advance(1_500);
    const stillBlocked = await f.login("local-test-password-only");
    assert.equal(stillBlocked.status, 429);
    assert.equal(stillBlocked.headers.get("retry-after"), "3");
    assert.match(await stillBlocked.text(), /3 seconds/);

    f.advance(2_500);
    const unlocked = await f.login("local-test-password-only");
    assert.equal(unlocked.status, 303);
    const cookie = unlocked.headers.get("set-cookie")!.split(";")[0];
    assert.equal((await f.get("/api/rooms", cookie)).status, 200);
  } finally { await f.close(); }
});
