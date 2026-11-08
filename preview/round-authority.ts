import crypto from "node:crypto";
import type { Express, Request, Response } from "express";
import { validRoomPoint } from "./room-security";

// Beta access and room capabilities are not a verified account identity.
// This build deliberately has no competitive or rewards adapter.
export const GAME_CAPABILITIES = Object.freeze({
  mode: "training", verifiedIdentity: null, rewards: false,
  competitiveLeaderboard: false, babelTravelSync: false,
});

export class RoundFailure extends Error {
  constructor(public status: number, public code: string) { super(code); }
}
type Point = { lat: number; lng: number };
type Guess = Point & { distance: number };
interface Round {
  id: string; owner: string; target: Point; guesses: Guess[];
  deadline: number; hardDeadline: number; finished: boolean; settled: boolean;
  requests: Map<string, { point: Point; attempt: number }>;
  rawPoints: number; netPoints: number; penalty: number; winningPinNumber: number;
  draft: Point | null;
}
export function distanceKm(a: Point, b: Point) {
  const radians = Math.PI / 180;
  const dLat = (b.lat - a.lat) * radians, dLng = (b.lng - a.lng) * radians;
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * radians) * Math.cos(b.lat * radians) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
}
export function roundPoints(km: number) {
  if (!Number.isFinite(km) || km < 0) return 0;
  if (km <= 1) return 5000;
  if (km <= 100) return Math.max(4500, Math.round(5000 - km * 5));
  return Math.max(50, Math.min(4500, Math.round(4500 * Math.exp(-(km - 100) / 1800))));
}

/** In-memory practice ledger only. Restart loses practice state, never real rewards. */
export class RoundAuthority {
  private rounds = new Map<string, Round>();
  private wallets = new Map<string, { points: number; rounds: number }>();
  constructor(private now = Date.now) {}
  open(owner: string, target: Point) {
    if (!validRoomPoint(target)) throw new RoundFailure(400, "INVALID_SERVER_TARGET");
    // Bounded retention; an evicted round is unknown, never recreated from a replay.
    for (const [id, round] of this.rounds) {
      if (this.now() > round.hardDeadline + 2 * 3_600_000) this.rounds.delete(id);
    }
    if (this.rounds.size >= 5000 || (!this.wallets.has(owner) && this.wallets.size >= 2000)) {
      throw new RoundFailure(503, "TRAINING_CAPACITY");
    }
    // Neither a browser mastery level nor membership flag can increase these.
    const round: Round = {
      id: crypto.randomUUID(), owner, target: { ...target }, guesses: [],
      deadline: this.now() + 60_000, hardDeadline: this.now() + 180_000,
      finished: false, settled: false, requests: new Map(),
      rawPoints: 0, netPoints: 0, penalty: 0, winningPinNumber: 1,
      draft: null,
    };
    this.rounds.set(round.id, round);
    if (!this.wallets.has(owner)) this.wallets.set(owner, { points: 0, rounds: 0 });
    return this.view(round);
  }
  private read(owner: string, id: string) {
    const round = this.rounds.get(id);
    if (!round || round.owner !== owner) throw new RoundFailure(404, "ROUND_NOT_FOUND");
    return round;
  }
  private settle(round: Round) {
    round.finished = true;
    if (round.settled) return;
    round.settled = true;
    const best = round.guesses.length ? Math.min(...round.guesses.map(g => g.distance)) : null;
    round.rawPoints = best === null ? 0 : roundPoints(best);
    // Original level-one rule: strictly over 30 km, best pin, once per round.
    round.penalty = best !== null && best > 30 ? 1000 : 0;
    round.netPoints = round.rawPoints - round.penalty;
    round.winningPinNumber = best === null ? 1 : round.guesses.findIndex(g => g.distance === best) + 1;
    const wallet = this.wallets.get(round.owner)!;
    wallet.points = Math.max(0, wallet.points + round.netPoints);
    wallet.rounds++;
  }
  private expire(round: Round) {
    if (!round.finished && this.now() >= Math.min(round.deadline, round.hardDeadline)) {
      // Original timeout behavior: only the draft already received by the
      // server may be auto-confirmed. A late browser position is not accepted.
      if (round.draft && round.guesses.length < 3) {
        round.guesses.push({ ...round.draft, distance: distanceKm(round.draft, round.target) });
        round.draft = null;
      }
      this.settle(round);
    }
  }
  private view(round: Round) {
    return {
      roundId: round.id, ...GAME_CAPABILITIES, maxAttempts: 3, secondsPerPin: 60,
      deadline: Math.min(round.deadline, round.hardDeadline), finished: round.finished,
      guesses: round.guesses.map(g => ({ ...g })),
      bestDistance: round.guesses.length ? Math.min(...round.guesses.map(g => g.distance)) : null,
      rawPoints: round.rawPoints, netPoints: round.netPoints, penalty: round.penalty,
      winningPinNumber: round.winningPinNumber,
      practiceWallet: { ...this.wallets.get(round.owner)! },
    };
  }
  snapshot(owner: string, id: string) {
    const round = this.read(owner, id);
    this.expire(round);
    return this.view(round);
  }
  submit(owner: string, id: string, requestId: string, point: Point) {
    const round = this.read(owner, id);
    if (!validRoomPoint(point) || typeof requestId !== "string" ||
        !/^[a-zA-Z0-9_-]{1,100}$/.test(requestId)) throw new RoundFailure(400, "INVALID_GUESS");
    const retry = round.requests.get(requestId);
    if (retry) {
      if (retry.point.lat !== point.lat || retry.point.lng !== point.lng) {
        throw new RoundFailure(409, "RETRY_PAYLOAD_CHANGED");
      }
      this.expire(round);
      return { ...this.view(round), deduplicated: true, acceptedAttempt: retry.attempt };
    }
    this.expire(round);
    if (round.finished) throw new RoundFailure(409, "ROUND_CLOSED_OR_EXPIRED");
    const guess = { lat: point.lat, lng: point.lng, distance: distanceKm(point, round.target) };
    round.draft = null;
    round.guesses.push(guess);
    round.requests.set(requestId, { point: { ...point }, attempt: round.guesses.length });
    if (round.guesses.length >= 3 || Math.round(guess.distance) === 0) {
      this.settle(round);
    } else {
      round.deadline = Math.min(this.now() + 60_000, round.hardDeadline);
    }
    return { ...this.view(round), deduplicated: false, acceptedAttempt: round.guesses.length };
  }
  finish(owner: string, id: string) {
    const round = this.read(owner, id);
    this.expire(round);
    this.settle(round);
    return this.view(round);
  }
  stage(owner: string, id: string, point: Point | null) {
    const round = this.read(owner, id);
    if (point !== null && !validRoomPoint(point)) throw new RoundFailure(400, "INVALID_GUESS");
    this.expire(round);
    if (round.finished) throw new RoundFailure(409, "ROUND_CLOSED_OR_EXPIRED");
    round.draft = point ? { ...point } : null;
    return this.view(round);
  }
}

export function mountTrainingRounds(app: Express, base: string, rounds: RoundAuthority) {
  const sessions = new Map<string, { owner: string; expires: number; activeRound?: string }>();
  function session(req: Request, res: Response) {
    const cookie = req.headers.cookie?.split(";").map(c => c.trim())
      .find(c => c.startsWith("babelseeker_training="))?.slice("babelseeker_training=".length);
    const existing = cookie && sessions.get(cookie);
    if (existing && existing.expires > Date.now()) return existing;
    for (const [key, value] of sessions) if (value.expires <= Date.now()) sessions.delete(key);
    if (sessions.size >= 1000) throw new RoundFailure(503, "TRAINING_CAPACITY");
    const token = crypto.randomBytes(32).toString("base64url");
    const value = { owner: crypto.randomUUID(), expires: Date.now() + 8 * 3_600_000, activeRound: undefined as string | undefined };
    sessions.set(token, value);
    res.cookie("babelseeker_training", token, {
      httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production",
      path: base, maxAge: 8 * 3_600_000,
    });
    return value;
  }
  app.get("/api/game/session", (_req, res) => res.json(GAME_CAPABILITIES));
  // No email, headers, browser tier, beta password or room token is verified SSO.
  app.use(["/api/game/rewards", "/api/game/leaderboard", "/api/game/progress"], (_req, res) =>
    res.status(403).json({ ...GAME_CAPABILITIES, error: "VERIFIED_IDENTITY_REQUIRED" }));
  for (const operation of ["guess", "finish", "draft"] as const) {
    app.post(`/api/game/round/${operation}`, (req, res) => {
      try {
        const member = session(req, res);
        if (!member.activeRound || member.activeRound !== req.body?.roundId) throw new RoundFailure(404, "ROUND_NOT_FOUND");
        const round = operation === "guess"
          ? rounds.submit(member.owner, member.activeRound, req.body?.requestId, { lat: req.body?.lat, lng: req.body?.lng })
          : operation === "draft" ? rounds.stage(member.owner, member.activeRound, req.body?.draftPin)
          : rounds.finish(member.owner, member.activeRound);
        res.json({ round });
      } catch (error) {
        const failure = error instanceof RoundFailure ? error : new RoundFailure(500, "ROUND_UNAVAILABLE");
        res.status(failure.status).json({ error: failure.code });
      }
    });
  }
  return {
    open(req: Request, res: Response, target: Point) {
      const member = session(req, res);
      if (member.activeRound) {
        const previous = rounds.snapshot(member.owner, member.activeRound);
        if (!previous.finished) throw new RoundFailure(409, "FINISH_CURRENT_ROUND");
      }
      const round = rounds.open(member.owner, target);
      member.activeRound = round.roundId;
      return round;
    },
  };
}
