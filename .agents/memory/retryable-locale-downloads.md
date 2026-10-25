---
name: Retryable locale downloads
description: Browser behavior and delivery constraints for translation catalogs that must recover from a failed download without reload.
---

Load translation catalogs with retryable same-origin requests rather than relying on a rejected dynamic JavaScript module import; browsers can cache a failed module record and skip another network request on retry. Keep generated catalog files under the application's protected static path, and resolve them from the app base so mounted paths continue to work.

**Why:** A failed catalog chunk import was not requested again after a retry in the browser, leaving the language switch permanently stuck until reload.

**How to apply:** For beta runtime downloads, package catalogs into the build's static output and fetch them with `cache: 'no-store'`; verify retry through the real browser flow and verify unauthenticated users cannot retrieve the catalog files.
