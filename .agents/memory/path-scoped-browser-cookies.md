---
name: Path-scoped browser cookies
description: Avoid false missing-cookie results in Playwright checks for applications mounted below the domain root.
---

When checking a cookie scoped to a mounted path such as `/play/`, query the browser context with a URL inside that path. Playwright filters returned cookies against the supplied URL, so querying only the origin root omits valid path-scoped cookies.

**Why:** The browser correctly stored the language cookie, but a root-scoped inspection made the test report it as absent.

**How to apply:** Use the mounted entry URL when inspecting cookies for beta access or language persistence under a base path.
