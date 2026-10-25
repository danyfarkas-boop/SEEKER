---
name: Beta session revocation
description: Operational constraints of server-side beta session revocation.
---

Beta access uses a stable shared `SESSION_SECRET` for signatures and PostgreSQL for session revocations. The revocation store is bounded; when full, increment the shared session epoch to invalidate all outstanding cookies rather than dropping a logout record.

**Why:** Dropping an active revocation at capacity could make a logged-out copied cookie valid again, while per-process signing keys or revocation maps make logout inconsistent across instances.

**How to apply:** Keep both the signing key and revocation state in shared deployment configuration/storage. Fail closed on database errors, and only clear expired revocation rows while holding the shared epoch row lock.
