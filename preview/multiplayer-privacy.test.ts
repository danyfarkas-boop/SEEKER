import assert from "node:assert/strict";
import test from "node:test";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

async function harness(base: string) {
  const reservation = createServer().listen(0, "127.0.0.1");
  await once(reservation, "listening");
  const address = reservation.address();
  if (!address || typeof address === "string") throw new Error("No test port");
  const port = address.port;
  await new Promise<void>(resolve => reservation.close(() => resolve()));
  const media = await mkdtemp(path.join(tmpdir(), "room-privacy-"));
  const child = spawn(process.execPath, ["--import", "tsx", "server.ts"], {
    env: { PATH: process.env.PATH, HOME: process.env.HOME, NODE_ENV: "production",
      BASE_PATH: base, PORT: String(port), BABELSEEKER_PREVIEW: "1", BABELSEEKER_MEDIA_DIR: media },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  child.stdout.on("data", d => { output += d; });
  child.stderr.on("data", d => { output += d; });
  const url = `http://127.0.0.1:${port}${base}`;
  function client() {
    let cookie = "";
    return {
      async request(route: string, body?: unknown) {
        const response = await fetch(`${url}api/rooms${route}`, {
          method: body === undefined ? "GET" : "POST",
          headers: { "Content-Type": "application/json", Cookie: cookie },
          body: body === undefined ? undefined : JSON.stringify(body),
        });
        const setCookie = response.headers.get("set-cookie");
        if (setCookie) {
          assert.match(setCookie, /HttpOnly/i);
          assert.match(setCookie, /SameSite=Strict/i);
          assert.ok(setCookie.includes(`Path=${base}`));
          cookie = setCookie.split(";")[0];
        }
        assert.match(response.headers.get("cache-control") || "", /no-store/);
        return { status: response.status, ...await response.json() };
      },
    };
  }
  for (let tries = 0; tries < 100; tries++) {
    if (child.exitCode !== null) throw new Error(`Test server stopped: ${output}`);
    try { if ((await fetch(`${url}api/rooms`)).ok) break; } catch {}
    if (tries === 99) throw new Error(`Test server not ready: ${output}`);
    await delay(100);
  }
  return { client, close: async () => {
    child.kill("SIGTERM");
    if (child.exitCode === null) await once(child, "exit");
    await rm(media, { recursive: true, force: true });
  } };
}

function secret(snapshot: any) {
  assert.equal(snapshot.hiderLocation, null);
  assert.equal(snapshot.hiderCityCountry, "");
  assert.equal(snapshot.hiderLandmarkInfo, "");
  for (const player of Object.values(snapshot.players) as any[]) {
    for (const field of ["score", "points", "netPoints", "totalPoints", "winningPinNumber"]) {
      assert.equal(Object.hasOwn(player, field), false, `hidden metadata: ${field}`);
    }
    for (const guess of player.guesses) {
      assert.deepEqual(Object.keys(guess).sort(), ["lat", "lng"]);
    }
  }
}

for (const base of ["/", "/play/"]) {
  test(`six-player secrecy, credentials, all routes, staggered results and reset (${base})`, { timeout: 40_000 }, async () => {
    const h = await harness(base);
    try {
      const players = Array.from({ length: 6 }, () => h.client());
      const outsider = h.client();
      const ids = players.map((_, i) => `player_test${i}`);
      const created = await players[0].request("/create", {
        playerId: ids[0], playerName: "Host", mode: "open_party", maxPlayers: 6,
      });
      assert.equal(created.status, 200);
      const roomId = created.room.roomId;
      secret(created.room);
      for (let i = 1; i < 6; i++) {
        const joined = await players[i].request("/join", {
          roomId, playerId: ids[i], playerName: `Seeker ${i}`, languageCode: "ro",
        });
        assert.equal(joined.status, 200);
        secret(joined.room);
      }
      assert.equal((await outsider.request(`/join`, { roomId, playerId: ids[0] })).status, 403);
      assert.equal((await outsider.request(`/join`, { roomId, playerId: "gemini_ai" })).status, 400);
      assert.equal((await outsider.request(`/${roomId}`)).status, 403);
      const list = await outsider.request("");
      assert.equal(list.rooms.length, 1);
      for (const field of ["hiderLocation", "hiderCityCountry", "hiderLandmarkInfo", "players"]) {
        assert.equal(Object.hasOwn(list.rooms[0], field), false);
      }
      assert.equal((await players[1].request("/start", { roomId, playerId: ids[0] })).status, 403);
      assert.equal((await players[1].request("/reset", { roomId, finishEarly: true, round: 1 })).status, 403);
      const start = await players[0].request("/start", { roomId });
      assert.equal(start.status, 200);
      assert.equal(start.room.status, "seeking");
      assert.ok(start.room.hiderMessage);
      secret(start.room);
      assert.equal((await players[0].request("/start", { roomId })).status, 409);
      assert.equal((await players[0].request("/reset", { roomId, round: 1, advanceDirect: true })).status, 409);
      assert.equal((await outsider.request("/join", { roomId, playerId: "player_late" })).status, 409);

      const update = await players[1].request("/update", { roomId, playerId: ids[1], languageCode: "en" });
      assert.equal(update.status, 200);
      secret(update.room);
      const draft = await players[1].request("/draft-pin", { roomId, draftPin: { lat: 12, lng: 13 } });
      assert.equal(draft.status, 200);
      assert.deepEqual(draft.room.players[ids[1]].draftPin, { lat: 12, lng: 13 });
      secret(draft.room);
      const chat = await players[1].request("/chat", { roomId, text: "hello", pingLocation: { lat: 14, lng: 15 } });
      assert.equal(chat.status, 200);
      assert.equal(chat.room.teamChat.at(-1).originalText, "hello");
      secret(chat.room);
      for (const route of ["/update", "/draft-pin", "/chat", "/guess"]) {
        assert.equal((await players[1].request(route, {
          roomId, playerId: ids[0], round: 1, text: "forged", lat: 0, lng: 0, draftPin: null,
        })).status, 403);
        assert.equal((await outsider.request(route, { roomId, playerId: ids[0] })).status, 403);
      }
      for (const point of [{ lat: 91, lng: 0 }, { lat: 0, lng: 181 }, { lat: "0", lng: 1 }, { lat: null, lng: 1 }]) {
        assert.equal((await players[0].request("/guess", { roomId, round: 1, ...point })).status, 400);
        assert.equal((await players[0].request("/draft-pin", { roomId, draftPin: point })).status, 400);
        assert.equal((await players[0].request("/chat", { roomId, text: "ping", pingLocation: point })).status, 400);
      }
      // Finish five players at different times; no early finisher receives
      // distances/points that could triangulate the answer for the sixth.
      let latest: any;
      for (let i = 0; i < 6; i++) {
        for (let pin = 0; pin < 3; pin++) {
          const result = await players[i].request("/guess", {
            roomId, round: 1, lat: pin * 10, lng: i * 10,
            maxGuesses: 1, points: 999999, distance: 0,
          });
          assert.equal(result.status, 200);
          assert.equal(result.room.players[ids[i]].guesses.length, pin + 1);
          assert.equal(result.room.players[ids[i]].draftPin, null);
          latest = result.room;
          if (i !== 5 || pin !== 2) {
            assert.equal(latest.status, "seeking");
            secret(latest);
            secret((await players[0].request(`/${roomId}`)).room);
          }
        }
        assert.equal((await players[i].request("/guess", {
          roomId, round: 1, lat: 0, lng: 0, requestId: "new_fourth_pin",
        })).status, 409);
        const cleared = await players[i].request("/draft-pin", { roomId, draftPin: null });
        assert.equal(cleared.status, 200);
        assert.equal(cleared.room.players[ids[i]].draftPin, null);
        latest = cleared.room;
        if (i !== 5) secret((await players[i].request("/chat", { roomId, text: "done" })).room);
      }
      assert.equal(latest.status, "finished");
      assert.ok(Number.isFinite(latest.hiderLocation.lat));
      assert.ok(latest.hiderCityCountry);
      assert.ok(latest.hiderLandmarkInfo);
      for (let i = 0; i < 6; i++) {
        const p = latest.players[ids[i]];
        for (const guess of p.guesses) {
          const radians = Math.PI / 180;
          const dLat = (latest.hiderLocation.lat - guess.lat) * radians;
          const dLng = (latest.hiderLocation.lng - guess.lng) * radians;
          const a = Math.sin(dLat / 2) ** 2 +
            Math.cos(guess.lat * radians) * Math.cos(latest.hiderLocation.lat * radians) * Math.sin(dLng / 2) ** 2;
          const distance = 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
          assert.ok(Math.abs(guess.distance - distance) < 0.000001);
        }
        const best = Math.min(...p.guesses.map((g: any) => g.distance));
        assert.equal(p.score, best);
        assert.equal(p.winningPinNumber, p.guesses.findIndex((g: any) => g.distance === best) + 1);
        const expected = best <= 1 ? 5000 : best <= 100 ? Math.max(4500, Math.round(5000 - best * 5))
          : Math.max(50, Math.min(4500, Math.round(4500 * Math.exp(-(best - 100) / 1800))));
        assert.equal(p.points, expected);
        assert.equal(p.totalPoints, Math.max(0, expected - (best > 30 ? 1000 : 0)));
        assert.deepEqual((await players[i].request(`/${roomId}`)).room, latest);
      }
      assert.equal((await players[0].request("/reset", { roomId, round: 1, finishEarly: true })).status, 409);
      const next = await players[0].request("/reset", { roomId, round: 1, advanceDirect: true });
      assert.equal(next.status, 200);
      assert.equal(next.room.round, 2);
      secret(next.room);
      assert.equal((await players[0].request("/guess", { roomId, round: 1, lat: 1, lng: 2 })).status, 409);
      assert.equal((await players[0].request("/reset", { roomId, round: 1, finishEarly: true })).status, 409);
      await players[0].request("/guess", { roomId, round: 2, lat: 1, lng: 2 });
      const early = await players[0].request("/reset", { roomId, round: 2, finishEarly: true });
      assert.equal(early.status, 200);
      assert.equal(early.room.status, "finished");
      assert.equal(early.room.players[ids[0]].totalPoints,
        Math.max(0, latest.players[ids[0]].totalPoints + early.room.players[ids[0]].netPoints));
      assert.equal((await players[0].request("/reset", { roomId, round: 2, finishEarly: true })).status, 409);
      assert.equal((await players[0].request(`/${roomId}`)).room.players[ids[0]].totalPoints,
        early.room.players[ids[0]].totalPoints);
      const waiting = await players[0].request("/reset", { roomId, round: 2 });
      assert.equal(waiting.status, 200);
      assert.equal(waiting.room.status, "waiting");
      assert.equal(waiting.room.hiderMessage, "");
      secret(waiting.room);
      const restart = await players[0].request("/start", { roomId });
      assert.equal(restart.status, 200);
      secret(restart.room);
    } finally { await h.close(); }
  });
}
