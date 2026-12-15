# Ballot Brawl art direction

Ballot Brawl aims for a **polished stylized toy diorama** look: bobblehead vinyl figures with cut-out photo heads,
fighting on small, densely dressed stage sets, bright and readable on a phone. It follows the studio standard
(utku-games/gaming-hq `STANDARDS.md`: materials, lighting, consistency, the visual feedback loop and its rubric) and
stays stylized, as every converted game does. This file states the bar in words, sets the palette and budgets, and
fixes the four review cameras.

## The quality bar

The bar is the finish of a current commercial party brawler with collectible-toy characters: everything on screen
looks like a well made physical toy photographed on a lit miniature set. Reviews score each rubric line as the gap
to that bar: 4 means a shot could sit next to the references at a glance, 5 means matched.

## References

Reference images are not chosen yet. The owner adds 3 to 5 screenshots of commercial games whose finish this game
should reach to `~/Desktop/gamescreenshots/ballot-brawl/`. They stay on the owner's machine and never enter this
repository; nothing from them is copied (no characters, designs, places, logos or UI). Until they exist, reviewers
score against this file and the rubric alone, and say so in the review.

## The look

- **Read first.** The two fighters, their health and the hit that just landed are always the clearest things on
  screen. Sets frame the fight; they never compete with it in brightness or contrast.
- **Figures are toys.** Bodies are rounded vinyl and plastic: soft bevels on every edge, a gentle sheen, a warm
  subsurface feel on skin-coloured parts and slightly darker crevices (baked or screen-space AO). Costumes carry
  readable detail (lapels, buttons, seams, prints) in the figure's own palette, never a flat single colour per part.
- **Heads are the joke and the focal point.** The photo head card is the biggest, sharpest thing on a figure: a clean
  cut-out with a thin, even paper-white border, lit to match the scene (a light rim and a soft shade on the side away
  from the key), never a flat unlit sticker.
- **Sets are miniature stages.** Each arena is a small, dense diorama with a clear theme: a foreground lip (desk edge,
  rail, ledge), the fight floor with real surface detail (planks with grain and wear, polished tile with reflections,
  rubber mat), and a dressed back wall (crowd, screens, columns, skyline). No empty floor beyond the fight area and
  no plain boxes standing in as props.
- **Big, cartoon effects.** Hits read at a glance: impact stars and sparks in the hitter's team colour, a short
  impact freeze, dust puffs on landing, speed lines on charge moves, confetti and paper bursts on knockouts. Effects
  are slapstick, never blood or gore.
- **Warm stage light.** A warm key light like a stage spot with soft shadows, a cool fill, a rim that separates dark
  suits from dark backdrops, and bloom only on practical lights, screens and effects.

## Palette

Values are sRGB. Team colours are fixed across every arena so the sides never get confused.

| Role | Colour |
| --- | --- |
| Team A (rings, markers, hit sparks) | `#3a8dff` |
| Team B | `#e8383a` |
| Title and finisher callouts | `#ffd43a` with a `#6a3a10` drop |
| UI panels | `#14122b` at 85% |
| Hit flash | `#ffffff` |

Each arena keeps one palette across floor, walls, trim, sky and fog (`src/view/arenaKinds.ts`):

| Arena | Floor | Walls | Trim and accent | Light mood |
| --- | --- | --- | --- | --- |
| The Chamber | wood `#7a5232` | green `#2e4a34` | brass `#c9a45a`, benches `#2f7d4a` | warm `#ffe9c4` key, green-grey fog `#24382b` |
| The Trading Floor | dark grid `#23262e` | navy `#101827` | ticker green `#30d07a`, gold `#e8b23a` | cool `#d8e6ff` key, night fog `#0b1222` |
| The Grand Gallery | marble `#d9d3c4` | oxblood `#7a2e2e` | gold `#d4af37`, ivory `#f2ece0` | soft `#fff2dc` key, warm fog `#4a2a28` |
| The Studio | black gloss `#1e1a24` | violet `#6a2a8a` | gold `#ffc84a`, red `#b0182a` | stage `#fff0e0` key, violet fog `#120e1a` |
| The Rooftop | concrete `#5a5e66` | slate `#1c2233` | safety yellow `#ffc84a` | sunset `#ffd0a0` key, sky `#1a2a5a` to `#e88a5a` |

## Lighting and atmosphere

- **Sky:** each arena's authored gradient sky (`environment` in `arenaKinds.ts`); the Rooftop's should become a
  painted sunset skyline with a city silhouette.
- **Key light:** the arena's sun, aimed at the arena centre, soft shadows (blur 2.5 texels, `src/view/renderLook.ts`).
- **Ambient occlusion:** contact shade under every fighter and in set crevices; the engine's SSAO where the budget
  allows.
- **Tone mapping and grade:** the engine's tone mapping, then the arena grade (saturation 1.1, contrast 1.06,
  vignette 0.3).
- **Fog:** depth fog from 25 m to 70 m (90 m on the Rooftop) in the arena's fog colour, so back walls sit behind the
  fight.
- **Bloom:** threshold 1.6, only screens, lamps and effects glow.

## Budgets

| Budget | Desktop web | Phone |
| --- | --- | --- |
| Frame rate | 60 fps | 30 fps or more, 60 where the device allows |
| Triangles drawn per frame (all passes, 4v4 with crowd) | 1.5 M | 600 k |
| Draw calls per frame | 600 | 300 |
| Hero model (one fighter with costume) | 8 k triangles, textures 1K | same |
| Face card | 384 px WebP (as shipped) | same |
| Props and set dressing | 2 k triangles per model, 512 px textures | same files |
| Arena backdrop (crowd, skyline cards) | 1K atlas per arena | 512 |
| Total download (web build) | under 5 MB (2.6 MB on 2026-12-15) | same |

Automated browsers use the machine's GPU but share it with other work, so the fps in `perf.json` is indicative only;
judge performance on a real device with the FPS counter (F3).

## Camera rules

- The match camera looks at the arena from the front and above and fits every standing fighter into the area left
  free by the HUD and touch buttons (`src/view/cameraFraming.ts`); it never cuts a fighter's head card.
- Set dressing near the camera stays below the fighters' heads, so nothing passes between the camera and the fight.
- Knockout replays and the match intro may push in; gameplay never does.

## Fixed review cameras

Four cameras, captured at 1280 by 720 in headless Chromium from the dev server by `scripts/review/capture.mjs`.
Each one opens a share link (or the lineup page), pins the page clock and random seed so CPU picks and AI choices
repeat, and drives the same clicks and key presses every run. Fights are timed in wall-clock milliseconds, so a
mid-fight frame can land a few ticks apart between runs.

| Camera | Opens | Setup | Capture |
| --- | --- | --- | --- |
| `chamber-intro` | `?duel=boris-johnson~keir-starmer` | The Chamber, 1v1 | 1.2 s after Start Brawl, during the intro |
| `trading-exchange` | `?duel=cristiano-ronaldo~lionel-messi` | The Trading Floor, 1v1 | 3.5 s after Start, then 10 punches walking forward |
| `rooftop-team` | `?duel=albert-einstein~nikola-tesla` | 2v2, The Rooftop | 4 s after Start, then 3 punches walking forward |
| `lineup-legends` | `lineup.html?category=legends&pose=idle` | the first six Legends in idle | after load |

Run it with the dev server up:

```bash
npm run dev -- --port 5185
node scripts/review/capture.mjs docs/review/<pass>/round-N
```

Screenshots, `perf.json` and the reviewer's scores of each pass are kept in `docs/review/<pass>/`. The starting
point is `docs/review/baseline/`.

## What "basic" looks like here (avoid it)

- Capsule and cylinder bodies in one flat colour per part, with no bevels, seams or costume detail.
- Head cards that look pasted on: unlit, no border, no shading, floating in front of the body.
- A flat checker or plain tiled floor running to the edges of the frame with nothing on it.
- Grey boxes standing in for props (the Rooftop's vents and plant rooms), and a plain gradient where a skyline or set
  wall should be.
- Rows of identical crowd figures with no variation in pose, height or colour.
- One light from above, flat shadows and no contact shade, so fighters seem to float.
- Hits that only flash white, with no sparks, freeze or dust.

## Review rubric

The rubric is the studio's (STANDARDS.md): Composition, Assets, Materials, Lighting, Atmosphere, Character and camera,
Performance, each scored 1 to 5. A pass is done when every line scores 4 or more, after at most 4 rounds.
