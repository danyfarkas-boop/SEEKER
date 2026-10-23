# BabelSeeker private beta

## Running on Replit

- Keep this beta separate from Babel.Travel; never reuse its keys, database, payments or accounts.
- Runtime: Node.js 22; package manager: pnpm 10.
- Install dependencies: `pnpm install`.
- Required Secrets: `GEOBABELSEEKER_API_KEY` (dedicated Gemini key) and `BABELSEEKER_BETA_PASSWORD` (at least 12 characters). Never put their values in files or chat.
- Run workflow: `pnpm run dev` builds the frontend and launches the protected server on `0.0.0.0:5000`.
- Checks: `pnpm run typecheck`, `pnpm test`, `pnpm run build`.

## Publishing and playtesting

- Publish as Reserved VM, one Node process: build `pnpm run build`, run `pnpm start`. Rooms and beta sessions are in memory; a restart clears them.
- Configure the required Secrets for publishing too. The launcher refuses to run without them.
- Share only the published URL and beta password with testers. Do not invite testers into the project editor.
- All game pages, bundles, APIs and recordings require beta login; `/healthz` is intentionally public. Sessions expire after eight hours.
- The beta gate defaults to English independently of browser/game language. Its native-language selector supports the game's 24 languages with a script-free GET form and explicit apply button. A separate, non-authenticating `babelseeker_beta_language` cookie remembers the choice for one year at the app base path; invalid choices fall back to English. Keep its small server-only messages independent of game catalogs and preserve the restrictive CSP.
- ZAPI must be visible on the beta entry page: one fairy touches the language selector, travels to the password field, and briefly whitens each border only at contact. Keep her visible after the introduction; reduced motion shows a static fairy instead of hiding her. The user reported the missing fairy repeatedly, so verify visibility after the animation as well as at its start. Keep this decorative, script-free CSS and never block input. Only a tiny embedded derivative of the existing illustration is public; CSP permits `img-src data:` but no public game assets or scripts.
- Server source and secrets stay on the server. Authenticated browsers can inspect downloaded frontend JavaScript; never promise to hide it completely.
- For 5–6 players, choose Meniu → Camere Live / Echipe, create an `open_party` room with capacity at least six, and share its room code. The room code is separate from the beta-access password.
- Use the existing free map, not Google Maps. Existing recorded voices are preserved; no replacement audio generation is configured.
- Automated checks do not replace real multi-device testing of joining, rounds, pins, timing, results, chat and reconnection.
