# Look pass 1: drawn fighters (2026-12-22)

The pass the baseline reviewers agreed on (`docs/review/baseline-arcade/review.md`): ink outlines and banded toon
shading on every figure, bordered and lit head cards, and a lower, tighter match camera. Pure technique; no new models.
Taken with `npm run review -- --out docs/review/look-pass-1`, headless Chromium on the Mac's GPU (Metal), 1280 by 720.

## What changed

- **Ink outlines:** the engine's depth outline pass, a 2.2 px deep plum ink fading out by 45 m, so figures and near set
  pieces are inked and back walls stay painted (`ARCADE_OUTLINES` in `src/view/renderLook.ts`).
- **Toon shading:** fighters and the crowd use three flat light bands instead of glossy vinyl; skin keeps a lighter
  shadow band (`src/view/surfaceLooks.ts`, `src/view/toonMaterials.ts`). Shadow normal bias 0.12 keeps the hard bands
  free of acne.
- **Head cards:** a thin paper-white sticker border drawn in the card's own shader, following the photo's smooth
  cut-out (no extra mesh or draw call), plus a soft warm rim (`src/view/stickerBorder.ts`, `src/view/headCard.ts`).
- **Match camera:** about 17 degrees down instead of 24, look-at at chest height, closer minimum distance and a smaller
  margin, so a 1v1 fills about half the screen height (`src/view/cameraRig.ts`, `src/view/cameraFraming.ts`).

## Counts

| Camera | Draw calls (baseline) | Triangles (baseline) | Frame rate (indicative) |
| --- | --- | --- | --- |
| `chamber-intro` | 297 (264) | 134 k (127 k) | 120 fps, p95 9.1 ms |
| `trading-exchange` | 323 (336) | 47 k (43 k) | 120 fps, p95 9.2 ms |
| `rooftop-team` | 319 (318) | 85 k (75 k) | 120 fps, p95 9.1 ms |
| `lineup-legends` (dev page) | 599 (598) | 163 k (149 k) | 120 fps, p95 9.1 ms |

Budgets are 600 draw calls and 1.5 M triangles on desktop, 300 and 600 k on phone. Triangles stay far inside both. The
chamber, trading floor and rooftop are over the phone draw-call budget, as the two latter were at baseline: the next
pass merges each fighter's parts into one mesh before crowds and props are added. The frame rate is capped by the
display's 120 Hz refresh on a shared GPU; judge it on a real device.

## Still open from the baseline list

Stiff tube limbs and narrow stances, identical crowd pegs, the bare rooftop and its gradient sky, clean grid floors,
the HUD to the arcade spec, hit sparks and freeze, and painted far layers. The special callout still crosses heads in
`trading-exchange` and `rooftop-team`.
