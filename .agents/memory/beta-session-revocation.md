---
name: Beta session revocation
description: Operational constraints of server-side beta session revocation.
---

Beta session signatures and logout revocations are kept in the server process. Revocations are bounded; if the cap is reached before expired entries can be reclaimed, rotating the process-local signing key invalidates all outstanding sessions to preserve revocation correctness.

**Why:** Dropping an active revocation at capacity could make a logged-out copied cookie valid again, while an unbounded process-local map could grow indefinitely.

**How to apply:** Keep this fail-closed behavior for the single-process beta. If beta access is moved to multiple server processes, share both the signing key and revocation state across them so a logout on one process is enforced by every process.
