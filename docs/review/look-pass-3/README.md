# Look pass 3: the fighter pass (2026-12-22)

Round 3 of the review loop, as the three reviewers agreed in `docs/review/look-pass-2/review.md`.
Taken with `npm run review -- --out docs/review/look-pass-3` after `npm run assets:fetch` (utku-assets v0.14.0), with
headless Chromium on the Mac's GPU (Metal) at 1280 by 720.

## What changed

- **Sculpted fighters:** bodies are built from the store's `brawl-fighter-kit` (utku-models
  `catalog/ballot-brawl-fighters.json`). It has lofted torsos for suit, coat, sports kit, toga and a plain top, with
  lapels, shirt fronts, buttons, stripes and sashes as flat shapes. It also has shaped sleeves with bicep and forearm
  forms, trouser and bare sporty legs, modelled fists, dress shoes, boots, trainers and a neck socket.
  - Every piece is stretched to the fighter's build and painted by role in the fighter's own colours.
  - A fighter is about 7 k triangles.
  - Each fighter is one merged skinned mesh plus its ink hull (`kitPlan.ts`, `fighterKit.ts`, `kitBody.ts`).
- **Shading:** every fighter surface uses one three-band toon ramp with no specular. The rim light is thinner and weaker
  (0.28, power 5), so the vinyl sheen is gone.
  - An inverted-hull outline about 4 px thick at 720 p stays even at any distance (`inkHull.ts`).
- **Head cards:** each card sits on the kit's neck socket, which is shaded under the chin. The card is 0.1 m in front of
  the neck, down from 0.16 m, and lower.
- **Camera:**
  - A 1v1 is pitched about 15 degrees, with a tighter margin and a closer minimum distance.
  - Team fights frame wider and pitch about 22 degrees, so fighters at different depths separate.
- **Callout and sparks:** both always rendered; the captures were simply taken at the wrong moment.
  - The FIGHT! callout comes at 2.2 s, so the Chamber shot is now taken at 2.6 s.
  - Sparks lasted 0.3 s and were hidden behind head cards. They are now bigger, warmer, last about 0.5 s and draw over
    the fighters.
  - The fight shots end on a hit step that punches until the rival's health bar drops and stops on that frame.
- **Paper:** the Trading Floor's slips all lie on the floor; none fall through the air.

## Counts

| Camera | Draw calls (round 2) | Triangles (round 2) | Frame rate (indicative) |
| --- | --- | --- | --- |
| `chamber-intro` | 183 (201) | 230 k (134 k) | 120 fps, p95 9.0 ms |
| `trading-exchange` | 187 (216) | 145 k (67 k) | 120 fps, p95 9.1 ms |
| `rooftop-team` | 154 (178) | 305 k (118 k) | 120 fps, p95 9.3 ms |
| `lineup-legends` | 191 (239) | 446 k (163 k) | 120 fps, p95 9.3 ms |

- Every shot is inside the phone budget of 300 draw calls and 600 k triangles. Triangle counts include the shadow and
  outline passes.
- The frame rate is capped at the display's 120 Hz, so it only shows the frame budget is met.
- `metrics.json` has the full counters.

## Compared with round 2, by eye

- **Fighters:** bodies read as sculpted figures, not pegs: shaped shoulders and chest, lapels and shirt fronts, fists
  and shoes. The hull gives every figure a solid dark contour.
- **Framing:** in the Chamber, the 1v1 fills a little over half the screen height, up from about 40 %. The empty floor
  band below the fighters is gone.
- **Hits and callouts:** the Trading Floor shot shows a landed punch with its spark burst and the hit flash. The
  Chamber shot shows the FIGHT! callout.

Still open:
- The Rooftop 2v2 is captured in a four-way scrum that framing cannot separate.
- The Trading Floor clinch still overlaps.
- The jersey's shorts still read as a short skirt.
- The crowd, the HUD and the near-layer props are unchanged.
