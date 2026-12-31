<!--
Art direction of Ballot Brawl: the target look of the fights, menus and lineup, written against the owner's references.
It keeps the 3D free-movement brawl and adopts the references' arcade presentation: hand-drawn figures, painted
layered stages with reacting spectators, the classic fighting-game HUD and big callouts and effects.
It follows utku-games/gaming-hq STANDARDS.md, sets the palette and budgets and fixes the nine review cameras.
-->

# Ballot Brawl art direction

Ballot Brawl aims for a **polished arcade fighter look on a 3D brawl**: figures that read as hand-drawn fighters,
painted stages full of spectators, and the loud, instantly readable presentation of a classic arcade fighting game,
while fighters keep moving freely in 3D in teams of up to four. It follows the studio standard (utku-games/gaming-hq
`STANDARDS.md`: materials, lighting, consistency, the visual feedback loop and its rubric) and stays stylized.

Rewritten on 2026-12-21 against the owner's references. Owner decision, same day: keep the 3D brawl and its gameplay
(free movement, teams up to 4v4, ring-outs) and take the references' presentation; a side-on, one-lane fighter was
considered and set aside, since it would redesign the game. The photo head cards stay: they are the joke.

## The quality bar

The bar is the finish of a classic arcade fighting game in its hand-drawn HD remaster: every frame reads at a glance
from across a room, characters are bold and characterful, stages are alive, and the HUD tells you the state of the
fight in one look. Reviews score each rubric line as the gap to that bar: 4 means a shot could sit next to the
references at a glance, 5 means matched.

## References

Five screenshots of commercial side-view arcade fighting games, chosen by the owner on 2026-12-15. They stay on the
owner's machine (gaming-hq `references/ballot-brawl/`) and never enter this repository; nothing from them is copied
(no characters, designs, stages, logos or UI). Reviewers get them side by side with the game's screenshots.

## What the references show (techniques, not content)

- **Fighters are big and readable.** The two fighters in the action fill about half the screen height; silhouettes
  are bold, with clear poses that exaggerate the action (wide stances, full extension on a strike).
- **Drawn, not rendered.** A dark outline of even weight round every figure, two or three flat shading tones per
  material with a crisp edge between them, saturated costume colours, and a few hand-placed highlights.
- **Painted stages in layers.** A painted sky and far skyline, a mid layer that sets the place (a temple, a factory, a
  dock), and a near layer of props framing the edges of the frame; parallax between them as the camera moves.
- **The stage is an audience.** Spectators line the mid layer, each one different (pose, build, clothes), and react:
  they cheer, flinch and celebrate a knockout.
- **The floor carries the place.** Planks, tiles or painted markings with visible wear, in the stage's palette, and a
  soft dark shadow under every fighter.
- **The arcade HUD.** Two long health bars across the top, mirrored from the centre, with a lagging damage segment; a
  large timer between them with a KO badge; names under the bars; portraits in the top corners; a power meter at
  each bottom corner; round and win pips.
- **Big callouts.** Round start, FIGHT!, KO, and the winner are huge letters with a gradient fill, a thick dark
  outline and a drop, centred, held for a beat.
- **Effects that sell the hit.** Projectiles have a white-hot core, a coloured aura and a trailing wake; hits throw
  bright sparks and a short freeze; specials flash the screen edge.

## The look

- **Read first.** The fighters in the current exchange, their health and the hit that just landed are always the
  clearest things on screen. Stages frame the fight; spectators and props never compete with it in contrast.
- **Toy figures, drawn finish.** Bodies keep their bobblehead proportions and costumes, rendered with an outline
  pass (inverted hull or screen-space edge) and banded toon shading (2 to 3 bands) instead of the vinyl sheen. Costume
  detail (lapels, buttons, seams, prints) is drawn as flat shapes in the figure's palette.
- **Heads stay the focal point.** The photo head card is the biggest, sharpest thing on a figure: a clean cut-out with
  a thin, even paper-white border inside the dark outline, a light rim and a soft shade away from the key, never a
  flat unlit sticker.
- **Stages are painted sets.** Each arena gets a painted far layer (sky and skyline cards), a dressed mid layer with
  its spectators, and near props at the frame edges below the fighters' heads. The floor has real surface detail and
  wear. No empty floor beyond the fight area and no plain boxes standing in as props.
- **Spectators react.** Crowd figures vary in pose, height, build and colour, idle with small offsets and their own
  weight-shifting sway, keep half an eye on the fight and turn their heads to it as it heats up, throw their arms up
  one after another on big hits, lean in, and jump on a knockout.
- **Arcade effects.** Hits read at a glance: sparks and impact stars in the hitter's team colour, a short impact
  freeze, dust on landing, speed lines on charge moves, outlined projectile specials with a core, aura and wake, and
  confetti and paper bursts on knockouts. Slapstick only, never blood or gore.

## HUD and callouts

- **Health:** for 1v1, two long bars from the top corners to the centre, mirrored, each with a lagging damage segment
  and the team colour on the frame; for team fights, the active fighter's bar is long and teammates show as small
  stacked bars under it.
- **Timer:** large outlined digits in the top centre, above a KO badge that flashes below 20% health.
- **Names and portraits:** portrait cards with a team-colour border in the top corners, names under the bars in the
  display face.
- **Power meter:** a segmented bar in each bottom corner that glows when a special is ready.
- **Callouts:** round, FIGHT!, KO, TIME, and the winner, in the title colour with a dark outline and drop, scaled in
  with a short overshoot and held about a second.
- **Touch buttons and key hints** stay clear of the health bars and the fighters.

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
| The Chamber | wood `#7a5232` | green `#2e4a34`, panelled below, pilasters above | brass `#c9a45a`, benches `#2f7d4a` with backrests | warm `#ffe9c4` key, green-grey haze `#5a7262` |
| The Trading Floor | scuffed carpet tiles | navy `#101827` | ticker green `#30d07a`, gold `#e8b23a` | cool `#d8e6ff` key, blue haze `#24345a` |
| The Grand Gallery | veined marble `#d9d3c4` | oxblood `#7a2e2e`, attic and coffered ceiling | gold `#d4af37`, ivory `#f2ece0` | soft `#fff2dc` key, warm haze `#9a6a58` |
| The Studio | black gloss `#1e1a24` | violet `#6a2a8a` | gold `#ffc84a`, red `#b0182a` | stage `#fff0e0` key, violet haze `#34244a` |
| The Rooftop | stained concrete `#6a6660` with helipad paint | slate `#1c2233` | safety yellow `#ffc84a` | sunset `#ffd0a0` key, sky `#1a2a5a` to `#e88a5a`, haze `#c8867a` |

## Lighting and atmosphere

- **Sky:** each arena's authored sky (`environment` in `arenaKinds.ts`), painted with clouds or a skyline silhouette,
  never a bare gradient; the Rooftop's becomes a painted sunset skyline.
- **Key light:** the arena's sun, aimed at the arena centre, soft shadows (blur 2.5 texels, `src/view/renderLook.ts`); the desktop `ultra` tier tightens them to 1.25 texels on a 4096 map (`src/view/ultraLook.ts`).
- **Ambient occlusion:** contact shade under every fighter (a firm core easing out, `src/view/blobShade.ts`) and in set
  crevices; on the `ultra` tier also under the store props (`src/view/propContact.ts`); the engine's SSAO where the
  budget allows.
- **Tone mapping and grade:** the engine's tone mapping, then the arena grade (saturation 1.1, contrast 1.06,
  vignette 0.42; 0.3 did not read on the darker arenas).
- **Fog:** depth fog from 8 m to 24 m (18 m to 110 m on the Rooftop) in a haze lighter than the arena's walls, so back
  walls, about 16 m from the camera, visibly lose contrast behind the fight (`ARENA_FOG_*` in `arenaKinds.ts`).
- **Bloom:** threshold 1.6, only screens, lamps, projectiles and hit effects glow.
- **Painted, not photographed.** Lighting supports the hand-drawn read: shading bands stay few and clean (on the `ultra`
  tier their edges are anti-aliased over a narrow blend, `src/view/smoothBands.ts`), the rim light becomes part of the outline, and the grade keeps colours saturated rather than filmic.

## Budgets

On 2026-12-29 the owner lifted the triangle and draw-call caps (graphics plan, headline 1: WebGPU, no budgets). The
frame-rate floors and the download size still hold; counts stay in `metrics.json` so a change in cost is still visible.

| Budget | Desktop web | Phone |
| --- | --- | --- |
| Frame rate | 60 fps | 30 fps or more, 60 where the device allows |
| Triangles drawn per frame (all passes, 4v4 with crowd) | no cap: the frame rate decides | no cap: the frame rate decides |
| Draw calls per frame | no cap: the frame rate decides | no cap: the frame rate decides |
| Hero model (one fighter with costume) | 8 k triangles, textures 1K | same |
| Face card | 384 px WebP (as shipped) | same |
| Props and set dressing | 2 k triangles per model, 512 px textures | same files |
| Arena backdrop (crowd, skyline cards) | 1K atlas per arena | 512 |
| Total download (web build) | under 5 MB (2.6 MB on 2026-12-15) | same |

Automated browsers use the machine's GPU but share it with other work, so the fps in `metrics.json` is indicative only;
judge performance on a real device with the FPS counter (F3).

## Camera rules

- The match camera looks at the arena from the front, lower than before (about 15 to 25 degrees down), so fighters
  read in profile against the painted stage; it fits every standing fighter into the area left free by the HUD and
  touch buttons (`src/view/cameraFraming.ts`) and never cuts a fighter's head card.
- In a 1v1 it frames the two fighters so they fill about half the screen height; in team fights it widens only as far
  as the spread of the fighters needs.
- Set dressing near the camera stays below the fighters' heads, so nothing passes between the camera and the fight.
- The fighting floor stays clear of props, for gameplay. Near-edge props are required in wide and team framings; a
  tight 1v1 framing may crop them, since its frame bottom meets the floor in front of the fighters (decided 2026-12-22).
- Knockout replays and the match intro may push in; gameplay never does. The set pieces are directed
  (`src/view/cameraDirector.ts`): the intro cuts to a low hero close-up of each fighter in turn, then pulls back; a
  super pushes in on its attacker with a Dutch tilt while the screen edge flashes in the team colour behind speed lines
  (`src/ui/superFlash.ts`); the win eases in on the winners and orbits them. Reduced motion turns all three off.
- The HUD's top band and its bottom power band are camera insets, so feet and ground rings stay clear of the key hint.

## Fixed review cameras

Nine cameras, captured at 1280 by 720 in headless Chromium by the engine's `utku-review` from the plan
`scripts/review/review.json`. Its page (`scripts/review/review.html`) boots the game for a share link, or the lineup scene, pins the page clock and random seed so CPU picks and AI choices
repeat, and drives the same clicks and key presses every run. Fights are timed in wall-clock milliseconds, so a
mid-fight frame can land a few ticks apart between runs; shots that wait for a HUD banner (READY?, FIGHT!, K.O.!,
FINISHER READY) start from that fight moment instead.

| Camera | Opens | Setup | Capture |
| --- | --- | --- | --- |
| `chamber-intro` | `?duel=boris-johnson~keir-starmer` | The Chamber, 1v1 | 0.4 s after the FIGHT! banner ends the intro |
| `intro-closeup` | `?duel=boris-johnson~keir-starmer` | The Chamber, 1v1 | 0.4 s after the READY? banner, the first intro close-up |
| `super-camera` | `?duel=keir-starmer~emmanuel-macron` | The Chamber, 1v1 | five taunts fill the meter, then the special fires the super; 0.3 s later |
| `victory` | `?duel=cristiano-ronaldo~lionel-messi` | The Trading Floor, 1v1 | punches until K.O.!, the replay skipped, 1.4 s into the win |
| `trading-exchange` | `?duel=cristiano-ronaldo~lionel-messi` | The Trading Floor, 1v1 | 3.5 s after Start, then 10 punches walking forward |
| `rooftop-team` | `?duel=albert-einstein~nikola-tesla` | 2v2, The Rooftop | 4 s after Start, then 3 punches walking forward |
| `polling-station` | `?duel=cristiano-ronaldo~lionel-messi` | The Polling Station, 1v1 | 3.5 s after Start, then 10 punches walking forward |
| `kick-hit` | `?duel=keir-starmer~emmanuel-macron` | The Chamber, 1v1 | 3.5 s after Start, 10 punches walking forward, then kicks until one lands |
| `lineup-legends` | `lineup.html?category=legends&pose=idle` | the first six Legends in idle | after load |
| `lineup-politicians` | `lineup.html?category=politicians&pose=idle` | the first six Politicians in idle, so suit cuts are judged side by side | after load |

Each camera also has a `-fps` run that plays 5 s after reaching the same frame and measures the frame rate. Every shot
reports the draw calls and triangles per frame over all passes, counted at the WebGL calls. The command starts its own
dev server and needs no window:

```bash
npx playwright-core install chromium        # once
npm run review -- --out docs/review/<pass>/round-N
npm run review -- --out .review/try --shots rooftop-team,rooftop-team-fps
```

Screenshots, `metrics.json` and the reviewer's scores of each pass are kept in `docs/review/<pass>/`. The baseline for
the arcade look is `docs/review/baseline-arcade/` (2026-12-21); `docs/review/baseline/` is the earlier diorama look.

## What "basic" looks like here (avoid it)

- Glossy toy bodies with no outline and smooth gradient shading, so figures read as 3D renders, not drawn fighters.
- Head cards that look pasted on: unlit, no border, no shading, floating in front of the body.
- A plain tiled floor running to the frame edges with nothing on it, and a bare gradient where a painted sky or
  skyline should be.
- Grey boxes standing in for props, and rows of identical, motionless spectators.
- Thin flat health bars and a small timer, with no portraits, meter or callouts.
- Hits that only flash white, with no sparks, freeze, dust or projectile wake.

## Review rubric

The rubric is the studio's (STANDARDS.md): Composition, Assets, Materials, Lighting, Atmosphere, Character and camera,
Performance, each scored 1 to 5. A pass is done when every line scores 4 or more, after at most 4 rounds.
