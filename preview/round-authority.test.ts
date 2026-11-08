import assert from "node:assert/strict";
import test from "node:test";
import { once } from "node:events";
import express from "express";
import { RoundAuthority, RoundFailure, GAME_CAPABILITIES, mountTrainingRounds, distanceKm, roundPoints } from "./round-authority";
import { previewPolicy } from "./policy";

const target = { lat: 41.8902, lng: 12.4922 };
const far = { lat: 0, lng: 0 };
const rejectsRound = (code: string) => (e: unknown) => e instanceof RoundFailure && e.code === code;

test("server owns the target, 60-second clock, 3 attempts and original distance formula", () => {
  let time = 1000;
  const ledger = new RoundAuthority(() => time);
  const round = ledger.open("server-session", target);
  assert.equal(round.deadline, time + 60_000);
  assert.equal(round.maxAttempts, 3);
  for (let pin = 1; pin <= 3; pin++) {
    const guess = ledger.submit("server-session", round.roundId, `pin_${pin}`, far);
    assert.equal(guess.guesses.length, pin);
    assert.equal(guess.bestDistance, distanceKm(far, target));
    time += 10;
  }
  const result = ledger.snapshot("server-session", round.roundId);
  assert.equal(result.rawPoints, roundPoints(distanceKm(far, target)));
  assert.equal(result.penalty, 1000);
  assert.equal(result.netPoints, result.rawPoints - 1000);
  assert.equal(result.practiceWallet.rounds, 1);
  assert.equal(result.practiceWallet.points, Math.max(0, result.netPoints));
  assert.throws(() => ledger.submit("server-session", round.roundId, "fourth", target),
    rejectsRound("ROUND_CLOSED_OR_EXPIRED"));
});

test("expired round cannot accept a new pin, extend its deadline or settle twice", () => {
  let time = 0;
  const ledger = new RoundAuthority(() => time);
  const round = ledger.open("owner", target);
  ledger.submit("owner", round.roundId, "first", far);
  time = 60_000;
  assert.throws(() => ledger.submit("owner", round.roundId, "late", target),
    rejectsRound("ROUND_CLOSED_OR_EXPIRED"));
  const expired = ledger.snapshot("owner", round.roundId);
  assert.equal(expired.finished, true);
  assert.equal(expired.guesses.length, 1);
  assert.deepEqual(ledger.finish("owner", round.roundId), expired);
  assert.equal(expired.practiceWallet.rounds, 1);
  const retry = ledger.submit("owner", round.roundId, "first", far);
  assert.equal(retry.deduplicated, true);
  assert.equal(retry.practiceWallet.rounds, 1);
});

test("retry is idempotent; changed payload, new ID after completion and another owner are rejected", async () => {
  const ledger = new RoundAuthority();
  const round = ledger.open("owner", target);
  const outcomes = await Promise.all(Array.from({ length: 12 }, async () =>
    ledger.submit("owner", round.roundId, "same", target)));
  assert.equal(outcomes.filter(r => !r.deduplicated).length, 1);
  for (const result of outcomes) {
    assert.equal(result.guesses.length, 1);
    assert.equal(result.practiceWallet.points, 5000);
    assert.equal(result.practiceWallet.rounds, 1);
  }
  assert.throws(() => ledger.submit("owner", round.roundId, "same", far), rejectsRound("RETRY_PAYLOAD_CHANGED"));
  assert.throws(() => ledger.submit("owner", round.roundId, "different", target), rejectsRound("ROUND_CLOSED_OR_EXPIRED"));
  assert.throws(() => ledger.submit("forged-owner", round.roundId, "same", target), rejectsRound("ROUND_NOT_FOUND"));
  assert.equal(ledger.finish("owner", round.roundId).practiceWallet.points, 5000);
  const next = ledger.open("owner", target);
  assert.notEqual(next.roundId, round.roundId);
  ledger.submit("owner", next.roundId, "same", target);
  assert.equal(ledger.finish("owner", next.roundId).practiceWallet.points, 10000);
  assert.equal(ledger.finish("owner", round.roundId).practiceWallet.points, 10000);
});

test("timeout confirms only the last draft received before the server deadline, once", () => {
  let time = 0;
  const ledger = new RoundAuthority(() => time);
  const round = ledger.open("owner", target);
  ledger.stage("owner", round.roundId, far);
  time = 60_000;
  assert.throws(() => ledger.stage("owner", round.roundId, target), rejectsRound("ROUND_CLOSED_OR_EXPIRED"));
  const finished = ledger.snapshot("owner", round.roundId);
  assert.equal(finished.guesses.length, 1);
  assert.equal(finished.bestDistance, distanceKm(far, target));
  assert.equal(finished.practiceWallet.rounds, 1);
  assert.deepEqual(ledger.finish("owner", round.roundId), finished);
});

test("penalty uses strictly over 30 km and only best pin; a timeout without pins has no penalty", () => {
  const ledger = new RoundAuthority();
  const round = ledger.open("owner", { lat: 0, lng: 0 });
  const at30 = { lat: 30 / 6371 * 180 / Math.PI, lng: 0 };
  assert.ok(Math.abs(distanceKm({ lat: 0, lng: 0 }, at30) - 30) < 1e-10);
  ledger.submit("owner", round.roundId, "bad", { lat: 10, lng: 10 });
  ledger.submit("owner", round.roundId, "better", at30);
  const result = ledger.finish("owner", round.roundId);
  assert.equal(result.penalty, 0);
  assert.equal(result.winningPinNumber, 2);
  assert.equal(ledger.finish("owner", ledger.open("owner", target).roundId).penalty, 0);
});

test("HTTP rejects forged scores, identity and progress; sessions own rounds, not browser player IDs", async () => {
  let time = 1000;
  const ledger = new RoundAuthority(() => time);
  const app = express();
  app.use(express.json(), previewPolicy("/"));
  const training = mountTrainingRounds(app, "/", ledger);
  app.post("/api/test-start", (req, res) => {
    try { res.json({ round: training.open(req, res, target) }); }
    catch (error) { res.status((error as RoundFailure).status).json({ error: (error as RoundFailure).code }); }
  });
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address() as { port: number };
  const url = `http://127.0.0.1:${address.port}`;
  const request = async (path: string, data?: unknown, cookie = "") => {
    const response = await fetch(url + path, {
      method: data === undefined ? "GET" : "POST",
      headers: { "Content-Type": "application/json", Cookie: cookie,
        Authorization: "Bearer forged-identity", "x-user-id": "fake-owner" },
      body: data === undefined ? undefined : JSON.stringify(data),
    });
    return { status: response.status, cookie: response.headers.get("set-cookie")?.split(";")[0] || "",
      body: await response.json() };
  };
  try {
    const created = await request("/api/test-start", { target: far, level: 7, maxAttempts: 100 });
    assert.match(created.cookie, /^babelseeker_training=/);
    const id = created.body.round.roundId;
    const malicious = {
      roundId: id, requestId: "accepted", ...far, hiderLocation: far,
      hiderLat: 0, hiderLng: 0, points: 9999999, totalPoints: 9999999,
      email: "fake@example.invalid", verified: true, isAdmin: true, premium: true,
      masteryLevel: 7, unlockedBadgeIds: ["all"], deadline: time + 3_600_000, maxAttempts: 99,
    };
    assert.equal((await request("/api/game/round/guess", malicious)).status, 404);
    const accepted = await request("/api/game/round/guess", malicious, created.cookie);
    assert.equal(accepted.status, 200);
    assert.equal(accepted.body.round.bestDistance, distanceKm(far, target));
    assert.equal(accepted.body.round.maxAttempts, 3);
    assert.equal(accepted.body.round.deadline, time + 60_000);
    assert.equal(accepted.body.round.verifiedIdentity, null);
    assert.equal(accepted.body.round.rewards, false);
    const retry = await request("/api/game/round/guess", malicious, created.cookie);
    assert.equal(retry.body.round.deduplicated, true);
    assert.equal(retry.body.round.guesses.length, 1);
    assert.equal((await request("/api/test-start", {}, created.cookie)).status, 409);
    time += 60_000;
    const late = await request("/api/game/round/guess", { ...malicious, requestId: "late", ...target }, created.cookie);
    assert.equal(late.status, 409);
    const finished = await request("/api/game/round/finish", { roundId: id, ...malicious }, created.cookie);
    assert.equal(finished.body.round.practiceWallet.rounds, 1);
    assert.notEqual(finished.body.round.practiceWallet.points, malicious.totalPoints);
    assert.deepEqual((await request("/api/game/session")).body, GAME_CAPABILITIES);
    for (const path of ["/api/game/rewards/claim", "/api/game/leaderboard", "/api/game/progress",
      "/api/babel-sync/score", "/api/babel-sync/login"]) {
      assert.equal((await request(path, malicious, created.cookie)).status, 403);
    }
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
});
