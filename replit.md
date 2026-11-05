# BabelSeeker private beta

## Running on Replit

- Keep this beta separate from Babel.Travel; never reuse its keys, database, payments or accounts.
- Runtime: Node.js 22; package manager: pnpm 10.
- Install dependencies: `pnpm install`.
- Required Secrets: `GEOBABELSEEKER_API_KEY` (dedicated Gemini key), `BABELSEEKER_BETA_PASSWORD` (at least 12 characters), and a stable `SESSION_SECRET` (at least 32 characters). Never put their values in files or chat. The Replit project's own `DATABASE_URL` stores shared beta session revocations; never connect Babel.Travel's database.
- Run workflow: `pnpm run dev` builds the frontend and launches the protected server on `0.0.0.0:5000`.
- Checks: `pnpm run typecheck`, `pnpm test`, `pnpm run build`.

## Publishing and playtesting

- User scope for tester beta: all gameplay categories, zones, controls and three pins are free; do not add account/subscription locks. Keep beta-password protection and abuse limits.
- User wants the map to use the available play area, with translucent essential commands and secondary photos/settings on demand, not a permanent split-screen dashboard. Show Next Round only after the round is finished.
- Use the original imported ZAPI artwork, without replacement character generation or animated facial modifications. Keep ZAPI absent from the password gate and visible inside the game.

- Post-merge setup applies `preview/beta-session-schema.sql` to the beta project's development database through `scripts/apply-beta-dev-schema.mjs`. Replit Publish applies the development schema to its production database; do not run schema mutations in production startup/build. Startup only seeds the singleton session-state row if absent, without resetting existing epochs.
- Beta cookies use the shared `SESSION_SECRET`, and logout revocations are stored in PostgreSQL so every instance enforces them. Game rooms are still process-local, so multiplayer remains limited to one Node process until room state is shared.
- Configure the required Secrets for publishing too. The launcher refuses to run without them.
- Share only the published URL and beta password with testers. Do not invite testers into the project editor.
- All game pages, bundles, APIs and recordings require beta login; `/healthz` is intentionally public. Sessions expire after eight hours; logout revocations are shared and survive restarts. Changing the beta password blocks new logins only; rotate `SESSION_SECRET` to invalidate every existing session.
- The beta gate defaults to English independently of browser/game language. Its native-language selector applies all 24 translations immediately in place with JavaScript, including errors and RTL metadata, without reading or clearing the password or submitting login. A separate, non-authenticating `babelseeker_beta_language` cookie remembers the choice for one year at the app base path; the current URL also records only the validated language for reloads when cookies are blocked. Invalid choices fall back to English. Without JavaScript, the GET form retains its explicit apply button; if both automatic persistence methods fail, the translated apply control and a status prompt reappear. Keep the small embedded beta catalog independent of game catalogs. The language controller is authorized by its exact SHA-256 CSP hash, never general script permissions.
- Do not show ZAPI on the tester password/login page: no fairy, flight, eyes, stardust or border-touch decoration there. The user explicitly requested complete removal from this page only; do not change ZAPI inside the game. Keep the language selector, immediate language switching and password protection intact.
- Server source and secrets stay on the server. Authenticated browsers can inspect downloaded frontend JavaScript; never promise to hide it completely.
- For 5–6 players, choose Meniu → Camere Live / Echipe, create an `open_party` room with capacity at least six, and share its room code. The room code is separate from the beta-access password.
- Use the existing free map, not Google Maps. ZAPI must speak every selectable language, not just display translated text. Preserve original recordings; generate missing speech using only the dedicated game key, without requiring installed device voices.
- Automated checks do not replace real multi-device testing of joining, rounds, pins, timing, results, chat and reconnection.
