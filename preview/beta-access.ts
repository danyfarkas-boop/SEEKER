import express, { type Express, type Request, type Response } from "express";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { BETA_MESSAGES, betaLanguage, betaDirection, type BetaLanguage } from "./beta-messages";
import { betaZapiMarkup, betaZapiStyles, betaZapiScript, betaZapiScriptHash } from "./beta-zapi";
import { betaLanguageScript, betaLanguageScriptHash } from "./beta-language";

const SESSION_SECONDS = 8 * 60 * 60;
const MAX_REVOKED_SESSIONS = 10_000;
const COOKIE_NAME = "babelseeker_beta";
const LANGUAGE_COOKIE = "babelseeker_beta_language";
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, char =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);

interface BetaOptions {
  password: string;
  base: string;
  secureCookies: boolean;
  lockoutMs?: number;
  now?: () => number;
  maxRevokedSessions?: number;
}

export function mountBetaAccess(app: Express, options: BetaOptions) {
  if (options.password.length < 12) {
    throw new Error("BABELSEEKER_BETA_PASSWORD must contain at least 12 characters.");
  }
  const revokedSessionLimit = options.maxRevokedSessions ?? MAX_REVOKED_SESSIONS;
  if (!Number.isSafeInteger(revokedSessionLimit) || revokedSessionLimit < 1) {
    throw new Error("maxRevokedSessions must be a positive safe integer.");
  }
  let secret = randomBytes(32);
  const now = options.now ?? Date.now;
  const lockoutMs = options.lockoutMs ?? 10 * 60 * 1000;
  const passwordDigest = createHash("sha256").update(options.password).digest();
  const attempts = new Map<string, { count: number; expires: number }>();
  const revokedSessions = new Map<string, number>();
  let nextRevocationCleanup = 0;
  const base = options.base;
  const sign = (value: string) => createHmac("sha256", secret).update(value).digest("base64url");
  const cookieOptions = { httpOnly: true, secure: options.secureCookies, sameSite: "lax" as const, path: base };

  function sessionFrom(req: Request) {
    const token = String(req.headers.cookie || "").split(";")
      .map(part => part.trim()).find(part => part.startsWith(`${COOKIE_NAME}=`))?.slice(COOKIE_NAME.length + 1);
    if (!token || token.length > 250) return null;
    const [expiry, nonce, signature, extra] = token.split(".");
    if (extra || !/^\d+$/.test(expiry) || !/^[A-Za-z0-9_-]{24}$/.test(nonce || "")) return null;
    const exp = Number(expiry);
    const timestamp = now();
    if (exp <= timestamp || exp > timestamp + SESSION_SECONDS * 1000 + 1000) return null;
    const expected = sign(`${expiry}.${nonce}`);
    if (!/^[A-Za-z0-9_-]{43}$/.test(signature || "") || signature.length !== expected.length ||
      !timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;
    return { nonce, expires: exp };
  }

  function cleanRevokedSessions(timestamp: number, force = false) {
    if (!force && timestamp < nextRevocationCleanup) return;
    nextRevocationCleanup = timestamp + 60_000;
    for (const [nonce, expiry] of revokedSessions) {
      if (expiry <= timestamp) revokedSessions.delete(nonce);
    }
  }

  function validSession(req: Request) {
    const session = sessionFrom(req);
    cleanRevokedSessions(now());
    return Boolean(session && !revokedSessions.has(session.nonce));
  }

  function preferredLanguage(req: Request, res: Response): BetaLanguage {
    const cookie = String(req.headers.cookie || "").split(";").map(part => part.trim())
      .find(part => part.startsWith(`${LANGUAGE_COOKIE}=`))?.slice(LANGUAGE_COOKIE.length + 1);
    const submitted = req.method === "POST" ? req.body?.lang : req.query.lang;
    const language = betaLanguage(submitted === undefined ? cookie : submitted);
    if (submitted !== undefined) {
      // This preference grants no access and never shares the session cookie.
      res.cookie(LANGUAGE_COOKIE, language, {
        secure: options.secureCookies, sameSite: "lax", path: base, maxAge: 365 * 24 * 60 * 60 * 1000,
      });
    }
    return language;
  }

  function loginPage(res: Response, language: BetaLanguage, status: 200 | 401 | 429 = 200, retryAfterSeconds = 0) {
    const text = BETA_MESSAGES[language];
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Content-Security-Policy", `default-src 'none'; script-src 'sha256-${betaZapiScriptHash}' 'sha256-${betaLanguageScriptHash}'; script-src-attr 'none'; style-src 'unsafe-inline'; img-src data:; form-action 'self'; frame-ancestors 'none'; base-uri 'none'`);
    return res.status(status).type("html").send(`<!doctype html>
<html lang="${language}" dir="${betaDirection(language)}"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>BabelSeeker — ${escapeHtml(text.title)}</title>
<style>body{margin:0;background:#080b1d;color:#f8fafc;font:17px system-ui;min-height:100dvh;display:grid;place-items:center}
main{box-sizing:border-box;width:min(92%,420px);min-width:0;margin-block:16px;padding:clamp(20px,5vw,32px);border:1px solid #343a58;border-radius:22px;background:#11162b;overflow-wrap:anywhere}
h1{font-size:27px;margin:0 0 12px}p{line-height:1.6;color:#cbd5e1}label{display:block;margin:24px 0 8px}
input,button,select{box-sizing:border-box;min-width:0;max-width:100%;width:100%;font:inherit;border-radius:10px;padding:13px}input,select{background:#080b1d;color:white;border:1px solid #64748b}
button{margin-top:18px;background:#175bff;color:white;border:0;cursor:pointer}small{display:block;color:#94a3b8;margin-top:24px}
.error{color:#fda4af}input:focus-visible,button:focus-visible,select:focus-visible{outline:3px solid #fbbf24;outline-offset:3px}
main.beta-gate{display:grid;position:relative;grid-template-columns:minmax(0,1fr);gap:0}
.beta-gate .beta-target::after{box-sizing:border-box}
.beta-gate .beta-target select,.beta-gate .beta-target input{width:100%}
.beta-gate .beta-password-label{margin-top:24px}
.beta-gate .beta-language-label{margin-top:24px}
${betaZapiStyles}
</style>
<main class="beta-gate" data-secure-cookie="${options.secureCookies}" dir="${betaDirection(language)}"><h1 class="beta-brand"><bdi>BabelSeeker</bdi></h1><p class="beta-subtitle">${escapeHtml(text.title)}</p>
<form method="get" action="${escapeHtml(base)}">
<label class="beta-language-label" for="language">${escapeHtml(text.language)}</label>
<span class="beta-target beta-language-target">
<select id="language" name="lang">${Object.entries(BETA_MESSAGES).map(([code, entry]) =>
  `<option value="${code}" lang="${code}" dir="${betaDirection(code as BetaLanguage)}"${code === language ? " selected" : ""}>${escapeHtml(entry.nativeName)}</option>`).join("")}</select>
</span>
<button class="beta-apply" type="submit">${escapeHtml(text.apply)}</button>
<span class="beta-language-notice" role="status" hidden></span></form>
<p class="beta-instructions">${escapeHtml(text.instructions)}</p>
    ${status !== 200 ? `<p role="alert" class="error beta-error" data-status="${status}" data-retry-seconds="${retryAfterSeconds}">${escapeHtml(status === 429
      ? `${text.throttled} ${text.waitTime.replace("{seconds}", String(retryAfterSeconds))}`
      : text.incorrect)}</p>` : ""}
<form method="post" action="${escapeHtml(base)}beta/login">
<input type="hidden" name="lang" value="${language}">
<label class="beta-password-label" for="password">${escapeHtml(text.password)}</label>
<span class="beta-target beta-password-target">
<input id="password" name="password" type="password" required maxlength="256" autocomplete="current-password">
</span>
<button class="beta-enter" type="submit">${escapeHtml(text.enter)}</button></form>
<small class="beta-note">${escapeHtml(text.note)}</small>
${betaZapiMarkup}
</main><script>${betaLanguageScript}</script><script>${betaZapiScript}</script></html>`);
  }

  app.get(`${base}healthz`, (_req, res) => res.json({ status: "ok" }));
  app.post(`${base}beta/login`, express.urlencoded({ extended: false, limit: "2kb" }), (req, res) => {
    const language = preferredLanguage(req, res);
    const timestamp = now();
    cleanRevokedSessions(timestamp, true);
    for (const [key, value] of attempts) if (value.expires <= timestamp) attempts.delete(key);
    const address = req.socket.remoteAddress || "unknown";
    const bucket = attempts.get(address);
    if ((bucket?.count ?? 0) >= 12 || (!bucket && attempts.size >= 1000)) {
      const retryAfterSeconds = bucket
        ? Math.max(1, Math.ceil((bucket.expires - timestamp) / 1000))
        : Math.ceil(lockoutMs / 1000);
      res.setHeader("Retry-After", String(retryAfterSeconds));
      return loginPage(res, language, 429, retryAfterSeconds);
    }
    const supplied = typeof req.body?.password === "string" ? req.body.password : "";
    const digest = createHash("sha256").update(supplied).digest();
    if (supplied.length > 256 || !timingSafeEqual(passwordDigest, digest)) {
      attempts.set(address, { count: (bucket?.count ?? 0) + 1, expires: bucket?.expires ?? timestamp + lockoutMs });
      return loginPage(res, language, 401);
    }
    attempts.delete(address);
    const payload = `${timestamp + SESSION_SECONDS * 1000}.${randomBytes(18).toString("base64url")}`;
    res.cookie(COOKIE_NAME, `${payload}.${sign(payload)}`, { ...cookieOptions, maxAge: SESSION_SECONDS * 1000 });
    res.setHeader("Cache-Control", "no-store");
    return res.redirect(303, base);
  });
  app.post(`${base}beta/logout`, (req, res) => {
    const session = sessionFrom(req);
    if (session && !revokedSessions.has(session.nonce)) {
      const timestamp = now();
      cleanRevokedSessions(timestamp, true);
      if (revokedSessions.size >= revokedSessionLimit) {
        // Keep memory bounded and fail closed if a burst exhausts the revocation budget.
        // Rotating the in-process signing key invalidates every outstanding session.
        secret = randomBytes(32);
        revokedSessions.clear();
      } else {
        revokedSessions.set(session.nonce, session.expires);
      }
    }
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
    if (req.path === base || req.path === `${base}beta/login`) return loginPage(res, preferredLanguage(req, res));
    return res.status(401).send("BabelSeeker beta: login required.");
  });
}
