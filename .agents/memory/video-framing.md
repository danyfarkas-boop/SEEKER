---
name: Video framing
description: Required framing for BabelSeeker landscape promotional videos.
---

Landscape promotional videos must use native 16:9 scenes filling the frame, not a vertical video centered over blurred side panels.

**Why:** The user explicitly rejected blurred lateral padding and requested a newly generated similar video if necessary.

**How to apply:** When adapting BabelSeeker promotional videos to landscape, generate landscape scenes rather than padding portrait footage. Preserve the existing voice and music when requested.

Image-to-video references must already have the target aspect ratio before generation.

**Why:** Image editing returned square fairy references despite a widescreen prompt. Video generation with `aspectRatio: "16:9"` then embedded the square scene between black side bars.

**How to apply:** Check reference dimensions, crop or recompose to true 16:9 before animating, and inspect frames from the start and end for borders and character visibility.
