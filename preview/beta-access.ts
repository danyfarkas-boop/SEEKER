import express, { type Express, type Request, type Response } from "express";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const SESSION_SECONDS = 8 * 60 * 60;
const COOKIE_NAME = "babelseeker_beta";

interface BetaOptions {
  password: string;
  base: string;
  secureCookies: boolean;
  now?: () => number;
}

export function mountBetaAccess(app: Express, options: BetaOptions) {
  if (options.password.length < 12) {
    throw new Error("BABELSEEKER_BETA_PASSWORD must contain at least 12 characters.");
  }
  const secret = randomBytes(32);
  const now = options.now ?? Date.now;
  const passwordDigest = createHash("sha256").update(options.password).digest();
  const attempts = new Map<string, { count: number; expires: number }>();
  const base = options.base;
  const sign = (value: string) => createHmac("sha256", secret).update(value).digest("base64url");
  const cookieOptions = { httpOnly: true, secure: options.secureCookies, sameSite: "lax" as const, path: base };

  function validSession(req: Request) {
    const token = String(req.headers.cookie || "").split(";")
      .map(part => part.trim()).find(part => part.startsWith(`${COOKIE_NAME}=`))?.slice(COOKIE_NAME.length + 1);
    if (!token || token.length > 250) return false;
    const [expiry, nonce, signature, extra] = token.split(".");
    if (extra || !/^\d+$/.test(expiry) || !/^[A-Za-z0-9_-]{24}$/.test(nonce || "")) return false;
    const exp = Number(expiry);
    if (exp <= now() || exp > now() + SESSION_SECONDS * 1000 + 1000) return false;
    const expected = sign(`${expiry}.${nonce}`);
    return Boolean(signature && signature.length === expected.length &&
      timingSafeEqual(Buffer.from(signature), Buffer.from(expected)));
  }

  function loginPage(res: Response, failed = false) {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'");
    return res.status(failed ? 401 : 200).type("html").send(`<!doctype html>
<html lang="ro"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>BabelSeeker — Test privat</title>
<style>body{margin:0;background:#080b1d;color:#f8fafc;font:17px system-ui;min-height:100dvh;display:grid;place-items:center}
main{box-sizing:border-box;width:min(92%,420px);padding:32px;border:1px solid #343a58;border-radius:22px;background:#11162b}
h1{font-size:27px;margin:0 0 12px}p{line-height:1.6;color:#cbd5e1}label{display:block;margin:24px 0 8px}
input,button{box-sizing:border-box;width:100%;font:inherit;border-radius:10px;padding:13px}input{background:#080b1d;color:white;border:1px solid #64748b}
button{margin-top:18px;background:#175bff;color:white;border:0;cursor:pointer}small{display:block;color:#94a3b8;margin-top:24px}
.error{color:#fda4af}input:focus-visible,button:focus-visible{outline:3px solid #fbbf24;outline-offset:3px}</style>
<main><h1>BabelSeeker · Beta</h1><p>Test privat / Private playtest</p>
<p>Introdu parola primită de la organizator pentru a intra în joc.</p>
${failed ? '<p role="alert" class="error">Parolă incorectă. / Incorrect password.</p>' : ""}
<form method="post" action="${base}beta/login">
<label for="password">Parola de test / Test password</label>
<input id="password" name="password" type="password" required maxlength="256" autocomplete="current-password">
<button type="submit">Intră în joc / Enter game</button></form>
<small>Acces doar la joc. Fără acces la editor, codul serverului sau conturile Babel.Travel.</small></main></html>`);
  }

  app.get(`${base}healthz`, (_req, res) => res.json({ status: "ok" }));
  app.post(`${base}beta/login`, express.urlencoded({ extended: false, limit: "2kb" }), (req, res) => {
    const timestamp = now();
    for (const [key, value] of attempts) if (value.expires <= timestamp) attempts.delete(key);
    const address = req.socket.remoteAddress || "unknown";
    const bucket = attempts.get(address);
    if ((bucket?.count ?? 0) >= 12 || (!bucket && attempts.size >= 1000)) {
      res.setHeader("Retry-After", "600");
      return res.status(429).send("Prea multe încercări. Încearcă peste 10 minute. / Try again in 10 minutes.");
    }
    const supplied = typeof req.body?.password === "string" ? req.body.password : "";
    const digest = createHash("sha256").update(supplied).digest();
    if (supplied.length > 256 || !timingSafeEqual(passwordDigest, digest)) {
      attempts.set(address, { count: (bucket?.count ?? 0) + 1, expires: bucket?.expires ?? timestamp + 600_000 });
      return loginPage(res, true);
    }
    attempts.delete(address);
    const payload = `${timestamp + SESSION_SECONDS * 1000}.${randomBytes(18).toString("base64url")}`;
    res.cookie(COOKIE_NAME, `${payload}.${sign(payload)}`, { ...cookieOptions, maxAge: SESSION_SECONDS * 1000 });
    res.setHeader("Cache-Control", "no-store");
    return res.redirect(303, base);
  });
  app.post(`${base}beta/logout`, (_req, res) => {
    res.clearCookie(COOKIE_NAME, cookieOptions);
    return res.redirect(303, base);
  });
  app.use((req, res, next) => {
    res.setHeader("Cache-Control", "private, no-store");
    if (validSession(req)) return next();
    if (req.path.startsWith("/api/") || req.path.startsWith(`${base}api/`)) {
      return res.status(401).json({ ok: false, code: "BETA_LOGIN_REQUIRED", error: "Beta login required." });
    }
    // No page content, media, API or JS bundle is served before login.
    if (req.path === base || req.path === `${base}beta/login`) return loginPage(res);
    return res.status(401).send("BabelSeeker beta: login required.");
  });
}
