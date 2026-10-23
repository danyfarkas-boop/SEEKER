import assert from "node:assert/strict";
import test from "node:test";
import { once } from "node:events";
import express from "express";
import { mountBetaAccess } from "./beta-access";

async function fixture() {
  const app = express();
  let clock = Date.now();
  mountBetaAccess(app, { password: "local-test-password-only", base: "/", secureCookies: true, now: () => clock });
  app.get("/api/rooms", (_req, res) => res.json({ rooms: [] }));
  app.get("/assets/test.js", (_req, res) => res.send("game-bundle"));
  app.get("/audio/intro.wav", (_req, res) => res.send("recording"));
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("No test server");
  const url = `http://127.0.0.1:${address.port}`;
  return {
    get: (path: string, cookie = "") => fetch(`${url}${path}`, { headers: { cookie } }),
    login: (password: string) => fetch(`${url}/beta/login`, {
      method: "POST", redirect: "manual",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ password }),
    }),
    logout: (cookie: string) => fetch(`${url}/beta/logout`, {
      method: "POST", redirect: "manual", headers: { cookie },
    }),
    expire: () => { clock += 8 * 60 * 60 * 1000 + 1; },
    close: () => new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve())),
  };
}

test("beta denies the game, API, media and source paths before login", async () => {
  const f = await fixture();
  try {
    const login = await f.get("/");
    assert.equal(login.status, 200);
    assert.match(await login.text(), /Test privat/);
    for (const path of ["/api/rooms", "/assets/test.js", "/audio/intro.wav", "/server.ts", "/.env", "/src/App.tsx"]) {
      assert.equal((await f.get(path)).status, 401);
    }
    assert.equal((await f.get("/healthz")).status, 200);
    const rejectedLogin = await f.login("wrong");
    assert.equal(rejectedLogin.status, 401);
    assert.match(await rejectedLogin.text(), /Parolă incorectă/);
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
    assert.match(await expiredGame.text(), /Test privat/);
    assert.equal((await f.get("/assets/test.js", cookies[0])).status, 401);
  } finally { await f.close(); }
});

test("beta logout clears the cookie and requires login for the game and APIs", async () => {
  const f = await fixture();
  try {
    const login = await f.login("local-test-password-only");
    assert.equal(login.status, 303);
    const cookie = login.headers.get("set-cookie")!.split(";")[0];
    assert.equal((await f.get("/api/rooms", cookie)).status, 200);

    const logout = await f.logout(cookie);
    assert.equal(logout.status, 303);
    assert.match(logout.headers.get("set-cookie") || "", /Expires=Thu, 01 Jan 1970 00:00:00 GMT/);
    assert.equal((await f.get("/api/rooms")).status, 401);
    const game = await f.get("/");
    assert.equal(game.status, 200);
    assert.match(await game.text(), /Test privat/);
  } finally { await f.close(); }
});

test("repeated wrong passwords are throttled and missing/short passwords fail closed", async () => {
  const f = await fixture();
  try {
    for (let n = 0; n < 12; n++) assert.equal((await f.login("wrong")).status, 401);
    const blocked = await f.login("wrong");
    assert.equal(blocked.status, 429);
    assert.equal(blocked.headers.get("retry-after"), "600");
    assert.throws(() => mountBetaAccess(express(), { password: "", base: "/", secureCookies: true }), /12 characters/);
  } finally { await f.close(); }
});
