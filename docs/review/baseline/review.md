# Baseline review

Independent reviewer; saw only the four screenshots, perf.json, docs/art-direction.md and the STANDARDS.md rubric. No reference images were chosen yet.

Scores are against the art direction's written bar (a commercial party brawler with toy figures on lit miniature
sets) and the rubric alone, with no side-by-side comparison. 4 means the same tier as a polished commercial game.

| Line | Score | Reason |
|---|---|---|
| Composition | 2 | Fighters are central, but floors fill half of each frame empty; no foreground lip; lineup is a row on bare tile |
| Assets | 2 | Peg/capsule bodies, grey boxes on the Rooftop, identical crowd pegs; heads mix photos, paintings, a sketch, busts |
| Materials | 2 | Only the Chamber planks carry a texture; bodies, desks, boxes and walls are flat colours with a uniform sheen |
| Lighting | 2 | A key light with shadows exists, but no visible AO or rim; head cards read unlit; lineup and Rooftop look flat |
| Atmosphere | 2 | Rooftop sky is a plain orange gradient, lineup wall a flat red; little depth fog; Trading Floor mood is closest |
| Character and camera | 2 | Framing fits fighters, but poses are stiff, Ronaldo and Messi overlap, the callout covers Tesla's and Einstein's heads |
| Performance | 4 | 70 to 120 fps in headless Chromium clears the 60 fps desktop bar; no phone, triangle or draw-call data to confirm |

## Shortcomings
- Fighter bodies (all scenes): single-colour capsules and cylinders, no bevels, seams or lapels; model beveled vinyl costumes.
- Head cards (all scenes): flat, unlit stickers with ragged cut edges and no paper border; add border, rim and side shade.
- Head-card sources (lineup): photo, oil painting, red-chalk sketch and marble bust clash; unify treatment or grade.
- Bull head (rooftop): card seen nearly edge-on and squashed; billboard it toward the camera or use a modelled head.
- Chamber crowd: rows of identical peg figures, same pose and height; vary pose, height, scale and add arms or papers.
- Chamber floor: uniform plank grid to the frame edge with no grain, wear or rug; add wear, a dispatch box or rug.
- Chamber benches: flat green slabs; add leather tufting, brass rails and a front despatch-box lip in the foreground.
- Trading Floor desks: plain grey slabs and blocky chairs; add monitors with bezels, cables, keyboards, clutter.
- Trading Floor ground: flat grey grid with a large empty foreground; add carpet pattern, desk rows or a rail lip.
- Rooftop vents and plant rooms: plain grey boxes with a yellow stripe, exactly the "basic" case; model real props.
- Rooftop sky: plain orange gradient with no skyline; paint the planned sunset skyline with a city silhouette.
- Rooftop floor: black and grey checker running to the edges; replace with concrete tiles, drains, stains, a parapet.
- Gallery lineup wall: flat red plane with simple columns and blank purple frames; add paintings, mouldings, lamps.
- Gallery floor: large empty marble foreground, low-res tile texture visible; add reflections, rope barriers, plinths.
- Contact shading: fighters lack clear AO under the feet beyond the team ring; add a soft blob or SSAO contact shade.
- Rim light: dark suits (Johnson, Starmer, Gates) merge into dark floors; add a rim light to separate them.
- Callouts: "RED CAPE RUSH!" sits over two head cards; move finisher text above the fighters or into the HUD band.
- Fighter overlap (trading): Ronaldo and Messi intersect; add body push-apart so figures never interpenetrate.
- "READY?" intro text: translucent grey with low contrast; use the gold #ffd43a with the #6a3a10 drop per the palette.
- Hit effects: the rooftop puff is a small orange smudge; add team-coloured stars, sparks and speed lines.

## Top gaps
1. Assets, not technique: fighter bodies are primitives; need beveled vinyl toy bodies with costume detail per figure.
2. Assets, not technique: Rooftop and Gallery sets are boxes, gradients and flat walls; need modelled props and a skyline.
3. Head cards: no border, no scene lighting, mixed source styles; a lit card shader with a paper rim fixes most of it.
4. Materials and lighting: flat colours everywhere and no AO or rim; add surface textures with wear, SSAO and a rim light.
5. Composition: empty foreground floors in every shot; add a foreground lip and floor dressing per arena.
