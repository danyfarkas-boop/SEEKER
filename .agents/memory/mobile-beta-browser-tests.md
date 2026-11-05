---
name: Mobile beta browser tests
description: How to run authenticated browser coverage for this isolated beta without false development-server failures.
---

Exercise the beta browser flow against the compiled production build with beta access enabled. The server's development middleware does not load the beta Vite configuration, which can produce false JSX runtime/import errors. Keep the password environment-injected and out of browser process variables, files, and logs; stub only optional media/tile dependencies when they are not under test.

**Why:** The first browser run used the server's development path and hit an unresolved localized JSX runtime import rather than a game defect.

**How to apply:** For future authenticated browser tests in this beta, build first, start the production-mode server on an isolated local port, keep the beta gate active, and continue treating JS import failures and browser console errors as test failures.

When concurrent work updates the browser tests during completion, verify the synchronized file rather than assuming the locally tested version is unchanged.

**Why:** A completion-time synchronization combined parallel edits into a malformed browser spec after its local run had passed.

**How to apply:** If final validation reports errors inconsistent with the previous run, inspect the current file and history, preserve both sets of intended coverage, then rerun checks against the integrated code.

For map zoom assertions with stubbed external tiles, read Leaflet's actual zoom state instead of relying on tile image DOM or a fresh request for every level.

**Why:** Empty stub responses leave no dependable decoded tile images, and zooming back to a cached level may issue no new tile request even though the map changed.

**How to apply:** Observe the map's zoom-end state for zoom controls; use pane movement or center state to verify joystick panning.

Chromium mobile emulation can emit a startup viewport resize with unchanged dimensions. Its viewport and media-preference events also arrive asynchronously even when Playwright's JavaScript clock is paused.

**Why:** Treating every startup resize as user activity canceled the first decorative demonstration; advancing the fake clock before a media-change event arrived counted the idle delay from the wrong point.

**How to apply:** Distinguish actual geometry changes from duplicate viewport notifications. In clock-driven browser tests, wait for the observable layout or preference response before advancing timers; retain a real-time check for animation progression.

Playwright's `selectOption` changes a native selector without necessarily moving focus away from a previously edited password field.

**Why:** An inactivity-animation test incorrectly expected flight while the password still had focus; the controller was correctly keeping the decoration idle.

**How to apply:** When simulating leaving the language control before an idle countdown, explicitly focus then blur it, or blur the actual active element. Do not weaken the production rule that pauses decoration while a field is focused.

Use subpixel tolerance rather than exact object equality when comparing real-time mobile SVG bounds.

**Why:** Chromium reported a 0.03 CSS-pixel difference for a stationary wand point across frames, causing a false animation failure.

**How to apply:** Keep phase/contact assertions strict, but allow less than half a CSS pixel of geometric rounding in stationary-bound comparisons.

For repeated in-round touch gestures, wait for the introductory hint to appear and disappear before interacting with the map.

**Why:** The map and pin button become visible before the delayed hint overlay appears. A longer gesture sequence can start successfully and then hit the overlay instead of the map, falsely suggesting zoom has become stuck.

**How to apply:** Synchronize with the actual intro lifecycle, not just map visibility. Wait before opening conditional control panels too: round startup can reset the active panel and unmount its joystick mid-test. Recompute touch coordinates from the current map bounds because the mobile layout can change during startup.

Audio playback starting successfully does not prove that hint text and speech are synchronized.

**Why:** A playback-only check missed the user's case where the text finished before delayed speech began.

**How to apply:** Hold the audio response beyond the old startup grace period, then use a clip longer than the hint's nominal countdown. Verify the text remains visible before playback and until audio ends; also dismiss while loading and verify that no speech starts afterward.

Live multilingual audio checks must reuse successful requests when resuming after provider quotas, and await actual media-time progression rather than a fixed subsecond delay.

**Why:** A burst of live synthesis reached a provider rate limit, while a fast cached response exposed audio-device startup latency after `play()` resolved. Neither indicated a missing language.

**How to apply:** Keep generated successes cached during the check, pause after rate limits, and use a bounded wait for `currentTime > 0`. Do not regenerate verified languages or treat a resolved play promise alone as proof of playback.

Browser init scripts run before the preview installs its storage namespace wrapper.

**Why:** Seeding an unprefixed player identity before bootstrap created a second seeker on navigation, filling a six-person test room after only three browsers.

**How to apply:** When a browser test seeds storage before bootstrap, use native keys with the preview namespace. Alternatively read the app-generated identity after bootstrap instead of inventing a parallel one.
