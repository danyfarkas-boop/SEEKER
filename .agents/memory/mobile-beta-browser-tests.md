---
name: Mobile beta browser tests
description: How to run authenticated browser coverage for this isolated beta without false development-server failures.
---

Exercise the beta browser flow against the compiled production build with beta access enabled. The server's development middleware does not load the beta Vite configuration, which can produce false JSX runtime/import errors. Keep the password environment-injected and out of browser process variables, files, and logs; stub only optional media/tile dependencies when they are not under test.

**Why:** The first browser run used the server's development path and hit an unresolved localized JSX runtime import rather than a game defect.

**How to apply:** For future authenticated browser tests in this beta, build first, start the production-mode server on an isolated local port, keep the beta gate active, and continue treating JS import failures and browser console errors as test failures.
