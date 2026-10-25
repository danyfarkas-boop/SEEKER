// Explicit local audit only. Uses injected credentials without printing them.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const probe = createServer();
await new Promise(resolve => probe.listen(0, "127.0.0.1", resolve));
const port = probe.address().port;
await new Promise(resolve => probe.close(resolve));
const base = `http://127.0.0.1:${port}`;
const child = spawn("pnpm", ["exec", "tsx", "server.ts"], {
  env: {
    ...process.env, PORT: String(port), NODE_ENV: "production", BASE_PATH: "/",
    BABELSEEKER_PREVIEW: "1", BABELSEEKER_BETA: "1",
    BABELSEEKER_MEDIA_DIR: path.resolve("media/audio"),
  },
  detached: true, stdio: "ignore",
});
const results = [];
function record(check, details) {
  results.push({ check, ...details });
  console.log(JSON.stringify(results.at(-1)));
}
async function request(route, cookie, data) {
  const response = await fetch(base + route, {
    method: data === undefined ? "GET" : "POST",
    headers: { ...(cookie ? { cookie } : {}), ...(data ? { "content-type": "application/json" } : {}) },
    ...(data === undefined ? {} : { body: JSON.stringify(data) }),
    signal: AbortSignal.timeout(30_000), redirect: "manual",
  });
  const body = await response.json().catch(() => ({}));
  return { response, body };
}
try {
  let ready = false;
  for (let i = 0; i < 200; i++) {
    try { if ((await fetch(base + "/healthz")).ok) { ready = true; break; } } catch {}
    await delay(100);
  }
  assert.ok(ready, "Audited server did not start");
  const gate = await fetch(base + "/").then(r => r.text());
  assert.ok(!gate.includes("beta-zapi") && gate.includes('id="language"'));
  record("actual-gate-no-fairy", { pass: true });
  const sessions = [];
  for (let i = 0; i < 6; i++) {
    const login = await fetch(base + "/beta/login", {
      method: "POST", redirect: "manual",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ password: process.env.BABELSEEKER_BETA_PASSWORD, lang: "en" }),
    });
    assert.equal(login.status, 303);
    sessions.push(login.headers.getSetCookie().find(c => c.startsWith("babelseeker_beta=")).split(";")[0]);
  }
  record("six-independent-beta-logins", { pass: true, count: sessions.length });
  for (const route of ["/api/admin/status", "/api/babel-sync/accounts"]) {
    assert.equal((await request(route, sessions[0])).response.status, 403);
  }
  record("legacy-admin-and-accounts-blocked", { pass: true });
  const recording = await fetch(base + "/audio/kore_cache/intro_en.wav", { headers: { cookie: sessions[0] } });
  const bytes = Buffer.from(await recording.arrayBuffer());
  assert.equal(recording.status, 200);
  assert.equal(bytes.subarray(0, 4).toString(), "RIFF");
  record("real-recorded-intro-delivered", { pass: true, bytes: bytes.length });
  const ids = sessions.map((_, i) => `audit_${Date.now()}_${i}`);
  let room;
  try {
    const created = await request("/api/rooms/create", sessions[0], {
      playerId: ids[0], playerName: "Audit Host", mode: "open_party",
      maxPlayers: 6, languageCode: "en", roomName: "Temporary audit room",
    });
    assert.equal(created.response.status, 200);
    room = created.body.room;
    for (let i = 1; i < 6; i++) {
      const joined = await request("/api/rooms/join", sessions[i], {
        roomId: room.roomId, playerId: ids[i], playerName: `Audit ${i}`, languageCode: "en",
      });
      assert.equal(joined.response.status, 200);
      room = joined.body.room;
    }
    assert.equal(Object.values(room.players).filter(p => p.role === "seeker").length, 6);
    record("six-players-share-one-room", { pass: true });
    const chat = await request("/api/rooms/chat", sessions[2], {
      roomId: room.roomId, playerId: ids[2], text: "Audit ready", senderLang: "en",
    });
    assert.ok(chat.body.room.teamChat.some(m => m.originalText === "Audit ready"));
    record("room-chat-propagates", { pass: true });
    const start = await request("/api/rooms/start", sessions[0], { roomId: room.roomId, languageCode: "en" });
    assert.equal(start.body.room.status, "seeking");
    const spot = start.body.room.hiderLocation;
    record("multiplayer-round-starts", { pass: true });
    record("hidden-answer-exposed-to-clients", { found: Number.isFinite(spot?.lat) && Number.isFinite(spot?.lng) });
    const ghost = await request("/api/rooms/draft-pin", sessions[1], {
      roomId: room.roomId, playerId: ids[1], draftPin: { lat: 51, lng: 0 },
    });
    assert.equal(ghost.body.room.players[ids[1]].draftPin.lat, 51);
    const guesses = await Promise.all(sessions.map((cookie, i) => request("/api/rooms/guess", cookie, {
      roomId: room.roomId, playerId: ids[i], lat: spot.lat, lng: spot.lng, maxGuesses: 1,
    })));
    assert.ok(guesses.every(g => g.response.ok));
    const finished = await request(`/api/rooms/${room.roomId}`, sessions[0]);
    assert.equal(finished.body.room.status, "finished");
    assert.ok(ids.every(id => finished.body.room.players[id].guesses.length === 1));
    record("six-player-pins-and-results", { pass: true });
    const nonHost = await request("/api/rooms/reset", sessions[5], { roomId: room.roomId, playerId: ids[5] });
    record("non-host-can-reset-round", { found: nonHost.response.status === 200 });
    const hint = await request("/api/gemini/hint", sessions[0], {
      hiderLocation: spot, languageCode: "en", seekerLocation: { lat: 51, lng: 0 },
    });
    record("live-ai-hint", {
      pass: hint.response.ok && typeof hint.body.hint === "string" && hint.body.hint.length > 0,
      status: hint.response.status, code: hint.body.code || null,
    });
  } finally {
    for (const cookie of sessions) {
      const logout = await fetch(base + "/beta/logout", {
        method: "POST", headers: { cookie }, redirect: "manual",
      });
      assert.ok([302, 303].includes(logout.status));
    }
    assert.equal((await request("/api/rooms", sessions[0])).response.status, 401);
    record("all-audit-sessions-logged-out-and-replay-rejected", { pass: true });
  }
} finally {
  try { process.kill(-child.pid, "SIGTERM"); } catch {}
  await writeFile("generated-artifacts/audit-smoke-results.json", JSON.stringify(results, null, 2));
}
