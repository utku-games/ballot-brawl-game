# Baseline for the arcade art direction (2026-12-21)

Taken with `npm run review -- --out docs/review/baseline-arcade` on develop before any arcade-look work, against the
art direction rewritten on 2026-12-21. The game still shows the earlier diorama look, so these shots are the starting
point that the arcade rounds are scored against. Headless Chromium on the Mac's GPU (Metal), 1280 by 720.

| Camera | Draw calls per frame | Triangles per frame | Frame rate (indicative) |
| --- | --- | --- | --- |
| `chamber-intro` | 264 | 127 k | 120 fps, p95 9.9 ms |
| `trading-exchange` | 336 | 43 k | 120 fps, p95 9.8 ms |
| `rooftop-team` | 318 | 75 k | 120 fps, p95 9.9 ms |
| `lineup-legends` (dev page) | 598 | 149 k | 120 fps, p95 9.6 ms |

Counts cover every pass (shadow maps, outlines, main pass), averaged over 30 frames at the shot moment; budgets are
600 draw calls and 1.5 M triangles on desktop. The frame rate is capped by the display's 120 Hz refresh and the GPU was
shared, so it says only that no camera is near the limit. Full numbers are in `metrics.json`; the end frames of the `-fps` runs it lists are not kept. The fights match the
earlier baseline (`docs/review/baseline/`) camera for camera: same picks, same CPU teammates, same moments within a few
ticks. The reviewers' scores against the references go in `review.md` here.
