# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses semantic versioning.

## [Unreleased]

### Fixed

- Dark-skinned spectators no longer look like they wear sunglasses (`src/view/crowdKitView.ts`): on the two darkest
  skin tones, which sit at the crowd floor, eyes and brows at `FACE_FEATURE_FLOOR` merged into one dark band from the
  fight camera. Their face features now floor at `DARK_SKIN_FEATURE_SHARE` 0.45 of the crowd floor, still under half
  the skin; every other tone keeps 0.05. Draw calls unchanged, 120 fps holds.

## [0.49.0] - 2027-01-02

Blind review (three reviewers, stacked pairs with version 1 on top and 2 below, each item twice with the order
swapped, stills and 2x stand crops): the darker face features won 24 to 12 (each reviewer 8 to 4); the 2x stand crops
went 17 of 18 to them and the Chamber crop 6 of 6. Full frames were mixed at low confidence.

### Fixed

- Crowd faces keep their eyes, brows and mouths on dim stages and dark skin (`src/view/crowdKitView.ts`): the crowd's
  dark floor (`CROWD_FLOOR` 0.16) lifted every face feature to the same grey as the two darkest skin tones, so features
  vanished on them and read muddy in the Chamber. Face features now floor at `FACE_FEATURE_FLOOR` 0.05 and stay at
  most half as bright as the skin on every tone; bodies, hair and hats keep the crowd floor. Draw calls unchanged.

## [0.48.0] - 2027-01-01

Blind review (three reviewers, stacked pairs with version 1 on top and 2 below, each item twice with the order
swapped, stills and 2x stand crops): the clearer crowd faces won 16 to 8 with 12 ties; all three picked them on the
Polling Station crop, while the Chamber stands leaned slightly to the old faces (a little muddier in shadow).

### Changed

- Crowd heads are drawn a touch larger (`CROWD_HEAD_SCALE` 0.8 to 0.88) so the clearer spectator faces of kit
  1.4.0 read from the fight camera (`src/view/crowdKitView.ts`). Draw calls unchanged.
- Store pin utku-assets v0.44.0 to v0.45.0 (`store-assets.json`): only `brawl-spectator-kit` changes, 1.3.0 to 1.4.0
  (utku-models 0.49.0): larger eyes that stand proud of the face, thicker brows, a wider mouth proud of the jaw.

## [0.47.0] - 2027-01-01

Blind review (three reviewers, stacked pairs with version 1 on top and 2 below, each item twice with the order
swapped, stills and 5-frame strips): the livelier calm crowd won 33 to 7 (9-3, 12-2, 12-2), and the strips agreed
across both copies. A render-side face readability lift (lighter face bands, darker features, a skin fill on WebGL)
came out null at 10 to 12 with 14 ties and was dropped (#230 closed, branch kept).

### Changed

- A calm crowd is never still: now and then each spectator gives a short cheer of their own, a small hop, a lean in,
  arms up and eyes on the fight, about 1.8 s long on a personal 12 to 20 s cycle, so a few people react at any moment
  between big hits (`src/view/crowdBursts.ts`, `src/view/crowdMotion.ts`).
- The idle bob is larger (0.012 to 0.018 m) and calm heads follow the fight more (watch share 0.55 to 0.68)
  (`src/view/crowdMotion.ts`).

### Performance

- Animation only: draw calls unchanged (Chamber intro 90, Polling Station 105, kick hit 90 on stills), 120 fps
  (display cap) on all three fps shots.

## [0.46.0] - 2026-12-31

Blind review (three reviewers, stacked pairs with version 1 on top and 2 below, each shot twice with the order
swapped, mapped through the key): the new crowd won 32 to 16. Two reviewers picked it on all 16 pairs (mixed poses
beat rows of identical two-arm raises); one picked the old crowd on all 16 (more energy); every swapped copy agreed.
Open follow-up: the calm crowd reads lower in energy; more single-arm and wave cheers may serve better than resting
arms.

### Changed

- The stands sit in more ways: seated spectators can fold their arms, sit forward with their hands by their knees,
  cheer with one fist or wave, besides the upright, heavy-build and clapping bodies (spectator kit 1.3.0 from
  utku-models). Habitual cheerers rest their arms on their own slow cycle while the crowd is calm, so a front row never
  holds the same both-arms-up pose in step; once the crowd is excited (0.2 and up) everyone's arms stay up
  (`src/view/spectatorBodies.ts`, `src/view/crowdMotion.ts`, `src/view/spectatorKit.ts`).
- Store pin utku-assets v0.36.0 to v0.44.0 (`store-assets.json`): only `brawl-spectator-kit` changes, 1.2.0 to 1.3.0
  (utku-models 0.48.0). Its triangle budget rose from 16000 to 22000 (21184 now) for the four new bodies; the crowd
  still draws one body per spectator, so the cost per person is unchanged.
- Neighbours on a row no longer merge: jitter along the bench is smaller (0.14 of the spacing), two people never sit
  closer than 0.9 of the spacing (`spacedX`), the Polling Station stand spaces its seats 0.7 m apart (was 0.62), and a
  chatting spectator turns and leans less toward their neighbour (`src/view/crowdLayout.ts`,
  `src/view/pollingStationSet.ts`, `src/view/seatedPosture.ts`).

### Performance

- On WebGL every body shape of the crowd shares one batched mesh per paint role (`THREE.BatchedMesh`, one multi-draw
  call each), so new body shapes add no draw calls: Chamber intro 132 to 96, Polling Station 147 to 111, kick hit 132
  to 96 draw calls at 1280x720 (still frames), 120 fps capped before and after (frame p95 about 9 to 10 ms). The opt-in WebGPU renderer has no multi-draw, so it
  keeps one instanced mesh per body node and role (Chamber intro 125 to 161 draw calls there)
  (`src/view/crowdKitView.ts`, `src/view/arenaModels.ts`).

## [0.45.0] - 2026-12-31

Blind review (three reviewers, balanced pairs with sides swapped, mapped through the key): the seated postures won
18 to 5 (9-1-6 and 8-0-8 with both copies of every stand crop and the chamber motion strip agreeing; the third reviewer
1-4-11 with no copy agreeing); full frames were ties. Open follow-ups: heads overlap in the middle row at the centre of
the stands, a green and grey back-row pair merge on the brick-wall shot, front-row sitters sometimes all raise both
arms in the same pose, and arms crossed and hands on knees need new spectator kit bodies.

### Changed

- Seated spectators no longer all sit the same way: each holds their own posture (upright, leaning back, elbows-on-knees
  forward, slouched to one side, or turned toward a neighbour to chat), rocks gently while calm, and rises off the bench
  leaning forward when a big hit excites the crowd past their own onset (between 0.55 and 0.8), so people stand up one
  after another and sit back down as the excitement fades. Postures only move and tilt the kit's existing seated
  bodies, so draw calls are unchanged (132 Chamber intro, 135 Polling Station, 154 kick hit) and faces are untouched
  (`src/view/seatedPosture.ts`, `src/view/crowdMotion.ts`, `src/view/crowdKitView.ts`).

## [0.44.0] - 2026-12-31

Blind review (three reviewers, balanced pairs with sides swapped, mapped through the key): the crowd changes won
36 to 0 (each reviewer 12 after, 0 before, 4 ties), every swapped copy agreed and no reviewer saw a glitch. Open
follow-up: crowd faces are still small, flat and featureless, and seated spectators share one pose.

### Changed

- The crowd reads as people instead of mannequins: everyone sways on their own phase, heads follow the middle of the
  fight (half their turn when calm, all of it when excited, at most 0.8 rad past the body's turn), big hits make calm
  spectators throw their arms up one after another (each at their own excitement onset between 0.25 and 0.75) and lean
  in, and faces are drawn in skin darkened to 0.3 instead of 0.45 so eyes and mouths read from the fight camera.
  Arms up swaps each spectator to their cheer body, which is an instanced layer drawn in the same pass, so the draw
  calls stay within two of 0.43.0 per arena (`src/view/crowdMotion.ts`, `src/view/crowdKitView.ts`).

## [0.43.0] - 2026-12-31

Blind review (three reviewers, balanced pairs with sides swapped, mapped through the key): round 2 won the full
frames 14-0, 13-0 and about 12-2 and the 2x feet crops 14-2 and 13-0 (ties only where no floor is in frame);
round 3, with the dark-floor cap, won 20 to 4 on the trading floor and rooftop (two reviewers 8-0 with every swapped
copy agreeing, one 4-4), and no reviewer called a shadow too heavy or a hole. Round 1 (the subtler first pass) was null.

### Changed

- Ultra tier: toon bands blend their edges over a narrow smoothstep on a fine, linearly filtered ramp instead of
  stepping per texel, so band edges on curved bodies no longer stair-step; bands keep their levels and places
  (`src/view/smoothBands.ts`, used by `src/view/toonMaterials.ts`).
- The fighter contact shadow disc is wider (0.72 m) and holds a dark core (0.9) over its inner 30% before easing out
  along a smoothstep over five rings, instead of a faint linear cone (`src/view/blobShade.ts`); it draws after the
  hit sparks and dust, so a hit's glow no longer washes out the shadow under the fighter being hit.
- Contact shade is scaled per arena (`src/view/contactStrength.ts`): full on the wood, tile and marble floors, and
  capped near 56% darkening on the dark trading floor, the studio and the dusk-lit rooftop, where full strength read as
  a black hole in the floor.

### Added

- Ultra tier: soft contact shade under the store props (trading desks and chairs, polling booths, rooftop pieces),
  a row of blobs along long footprints, in the ink's plum, as one instanced draw per arena (`src/view/propContact.ts`).

## [0.42.0] - 2026-12-30

### Added

- An `ultra` look tier on the classic WebGL renderer, the default on desktop: a 4096-texel sun shadow map with a
  1.25-texel blur for tighter, crisper shadows, 8x MSAA with light sharpening, full-opacity ink, glossier
  floors, thinner haze and a grade with more contrast and saturation and warm midtones, highlight gain left neutral
  (`src/view/ultraLook.ts`). The look before it is the `classic` tier, kept on phones, on WebGPURenderer (also when
  it fails to start and the classic renderer stands in) and with `?look=classic`; `?look=ultra` forces ultra on a
  WebGL session. The choice is `src/core/lookTier.ts`, and review shots record it in `metrics.json`.
- Renderer choice (graphics plan, headline 1): `src/core/rendererBackend.ts` keeps the classic WebGL renderer as the
  default and wherever WebGPU is missing, and `?renderer=webgpu|fallback|webgl` forces one that can run;
  `docs/webgpu-port.md` lists each ported file, the order and the GPU numbers.
- Review shots record the graphics backend in `metrics.json`.
- Three.js WebGPURenderer behind `?renderer=webgpu` (WebGPU) and `?renderer=fallback` (its WebGL2 backend), through
  utku-engine's `createGpuGameRenderer`, loaded on demand, so classic sessions download only about 7 kB more (gzip) than before, the newer engine. The
  classic WebGLRenderer stays the default: WebGPU held 60 fps on every shot but was slower on two (`docs/webgpu-port.md`).
- TSL node-material ports of the game's five shader patches in `src/view/gpu/`, each with a test of how it attaches to
  its material: the fighter and crowd ink hulls, the costume paint, the prop finish (on node twins of the prop
  materials) and the head cards' sticker border; fighter and face rims use the engine's `addGpuRimLight` and the hit
  effects its `gpuParticleView`.
- Review shots on WebGPURenderer count draws from the renderer's own per-frame counters, and every review shot records
  the distinct materials and compiled programs and pipelines before and after its measured run.

### Changed

- utku-engine pinned at v0.22.1 (was v0.19.0).
- The portal build check matches the CrazyGames adapter by `CrazyGames` and `requestAd(`, since three's WebGPU code
  calls `requestAdapter`.
- The triangle and draw-call caps in `docs/art-direction.md` are lifted on the owner's call; the frame-rate floors and
  the download size still hold.

## [0.41.0] - 2026-12-29

### Changed

- Arenas with still sets (the Chamber, the Grand Gallery, the Studio, the Rooftop and the Polling Station) merge their
  plain set pieces into one mesh per material when built (`staticMerge.ts`), so the set costs a few draw calls instead
  of one per piece. The politicians lineup draws 175 instead of 331 (gate 294), the legends lineup 141 instead of 291,
  and the Chamber fight 131 instead of 240; the lineup captures are pixel-identical and every shot stays at 120 fps.

## [0.40.0] - 2026-12-28

### Changed

- The crowd looks like real people instead of mannequins. The spectator kit is now brawl-spectator-kit 1.2.0 (store
  pin v0.31.0 to v0.36.0; no other pinned asset changed): jackets and tops with shoulders and a waist, open jackets
  over a shirt and collar, belted trousers with knees, shaped sleeves, hands and shoes, and heads with a jaw and real
  hair shapes. Each spectator gets a shirt colour (`SHIRT_COLORS`). The crowd drops the fighters' ink outline and is
  shaded in six soft bands, builds and heights stay within everyday proportions (no stretched bodies), heads are drawn
  at 0.8 of the kit size, and the Polling Station voters wear muted everyday colours instead of bright tops. Draw
  calls fall by about 32 per arena (no crowd outline layers).

## [0.39.0] - 2026-12-28

### Added

- Suit cuts: every suited fighter now has their own cut and colour (double-breasted, three-piece with a watch chain,
  open collar, ceremonial sash, scarf, shirtsleeves with braces, campaign rosette and a mandarin tunic), so no two
  politicians wear the same outfit (`src/view/suitCuts.ts`).
- A `lineup-politicians` review camera, so suits of the same colour family are judged side by side.

### Changed

- The spectator kit crowd reads as people rather than toys: a thinner, softer outline, heads at everyday proportions,
  faces in darkened skin instead of black dots, softer shading bands, muted everyday clothes, and heads that look
  around when calm and turn to the fight when excited.

## [0.38.0] - 2026-12-28

### Changed
- Stage props are drawn, not rendered: hard edges found at load time (`view/propEdges.ts`) are painted in the prop
  finish as light worn outer corners and thin ink in inner creases, fading out beyond 40 m; the dark scuff specks are
  gone. The Chamber's bench fronts get drawn panelling with a lighter nosing and a dark kick plinth
  (`view/benchPanels.ts`); the Polling Station's booths get toon-folded curtains, VOTE boards and thicker frames
  (`view/boothPaint.ts`); each Trading Floor desk gets its own printed mat with a keyboard, papers and a coffee ring
  (`view/deskPaint.ts`, `view/deskTops.ts`). At most seven more draw calls per arena, no download.

## [0.37.0] - 2026-12-26

### Added
- Painted costumes: costume cloth carries brush strokes over a fine twill, from one 64 x 64 tile painted at load time
  (`view/costumeTile.ts`, `view/costumePaint.ts`), so it adds nothing to the download. The fighter merge marks cloth
  vertices, so skin, hair, shoes and held props stay flat, and the toon bands are unchanged.
- Stage props have a used finish: grime near the floor, rubbed tops, scuffs and polished streaks (`view/propFinish.ts`).
  Floors, walls, screens and pictures are left alone.
- Directed set pieces (`view/cameraDirector.ts`): the match intro cuts to a low hero close-up of each fighter in turn and
  pulls back to the fight; a super pushes in on its attacker with a Dutch tilt and flashes the screen edge in the team
  colour behind speed lines (`ui/superFlash.ts`); the win eases in close on the winners and orbits them. Reduced
  motion turns them off, as it did the old finisher zoom, which the super push-in replaces.
- Three review cameras, `intro-closeup`, `super-camera` and `victory`, with `-fps` runs; review steps can wait for a
  HUD banner, tap a key, or punch until a banner shows.

### Changed
- The camera keeps fighters above the HUD's bottom power band, so feet and ground rings no longer sit under the key hint.
- The `chamber-intro` review camera waits for the FIGHT! banner instead of a fixed time, so its frame matches between runs.

## [0.36.0] - 2026-12-26

### Added
- A sixth review camera, `kick-hit`, lands a kick in The Chamber, so kicks are reviewed too.
- A fifth review camera, `polling-station`, frames The Polling Station from the 1v1 fight start (shot and `-fps` run
  in `scripts/review/review.json`), so the sixth arena gets the same look and frame-rate checks as the others.
- Online play is out of beta. **Quick match** on the online menu finds a 1v1 opponent in one of six public rooms per
  game version (`net/quickMatch.ts`): it joins a waiting player, opens an empty room and waits, or moves on from a full one.
- **Rejoin the fight**: in a 2v2 or Party, a guest whose connection drops mid-match is offered Rejoin on the online
  menu and gets its own fighter back from the CPU while the match is still running. The host gives every guest a
  one-use secret ticket at the start (`net/rejoinBook.ts`, new `Ticket`, `Rejoin` and `Resume` messages; protocol
  version 8, so older pages are turned away by their Hello).
- Guests now see the hold banner when the fight waits for another guest whose page is hidden, not only for the host.
- **Combo trials** in Training: six goals per fighter built from its own moves (two-hit chain, three- and four-hit
  combos, its forward kit move, its signature special and its finisher), shown on the Training bar and saved per fighter
  in local storage (`game/training/comboTrials.ts`, `game/trialSave.ts`). Counter specials tell you to set the dummy
  to CPU attacks; **Next combo trial** on the pause menu skips ahead. A test clears all six for every fighter in
  simulated Training.
- **Ranked**: a local ladder against the CPU with six tiers (Bronze to Champion), rank points with a streak bonus, tier
  floors that a loss never drops you below, and a CPU that gets harder by tier (`src/ranked/`). Each UTC month is a
  season; its best tier becomes a reward title on the ladder and Trophies screens and half the points carry over.
  Stored on the device only (`game/rankedSave.ts`), with no accounts or servers.
- **Keys**: remap every keyboard action of both players from the title screen (`input/keyRemap.ts`,
  `game/keysFlow.ts`); a key in use swaps, the menu keys stay reserved, and the move list, Training bar, key legend
  and title hint print the remapped keys.
- **The Polling Station**, a sixth arena: a school hall on election day with voting booths, a glowing tally board,
  bunting, a spectator stand, registration desks and ballot boxes, built from the existing kits (spectator kit, store
  desks and chairs, the surface atlas's Tiles floor and Brick wall), with its own music track "Recount". It is in
  Brawl, Party, Online, Daily Challenge and Ranked. Online protocol version 9, so older pages are turned away by
  their Hello; the Daily Challenge of some dates moves to a different arena.
- Phone play: a **left-handed** touch layout (title screen, saved), a short buzz on each fight button press where the
  phone can vibrate, the screen kept awake during matches (Screen Wake Lock, `ui/screenWakeLock.ts`), and a hint to
  turn a portrait phone sideways.
- An offline **desktop app** build: the `desktop` build target and `npm run build:desktop [platform] [arch]`, which
  packages it in an unsigned Electron shell (`scripts/desktop/`, pinned Electron 45.8.2 and @electron/packager
  20.3.1, fetched by npm exec, not dependencies). It has a smoke check (`BALLOT_DESKTOP_SMOKE=1`); see
  `docs/desktop.md`. Signing needs the owner.
- **Input display** setting: Player 1's last eight inputs (stick direction and buttons) at the left edge of a fight
  (`input/inputHistory.ts`, `ui/inputDisplay.ts`).

### Changed
- The Trading Floor's forty lying paper slips merge into one mesh and each statue into one mesh
  (`view/marketStatues.ts`), so the stage fits the phone draw-call budget with no change to how it looks.
- The Rooftop sunset reads: the sky card spans only the slice the match camera sees, so the ramp runs from deep blue
  to the orange horizon glow; the near towers carry a hot sunset rim; skyline windows light at varied brightness with
  some towers left dark; the side roofs' bare back corners get a parapet,
  water tanks, a vent and an AC unit; the sky card reaches down behind the skyline gaps with the sun glow low between
  the towers and a warmer haze, so a peach band glows behind the city; and every neighbouring parapet carries a
  sunlit yellow cap and a yellow band along its face. The Rooftop's plain boxes merge into one mesh per material
  (`view/boxBatch.ts`), which brings the team camera back under the phone draw-call budget.
- The hit flash is a softer warm white, so a fighter who is hit keeps its costume colour instead of flashing to a
  blank white body.
- The Rooftop skyline gains a near layer of dark towers with many lit windows in front of the hazy ones, so the city
  reads in depth instead of as a flat pink wash.
- Impact stars are compact and sit at chest height under every face card, shrink when two hits land close together in
  team fights (`view/starPlacement.ts`), hit sparks fly flat instead of up into the faces, and a hit kicks a puff of
  dust from the defender's feet.
- Strike keys read at a glance: a punch pulls its arm in at the end of the wind-up and snaps it long on the first
  active frame, and a kick does the same with its leg (`view/strikeStretch.ts`).
- Each stage dresses its own crowd: the Chamber benches wear richer suits and the Polling Station stand
  election-day casuals in the hall's brick, red, blue and mustard (`view/crowdLayout.ts`), so the back rows no longer read as identical grey figures.
- The Polling Station is framed for the match camera: booths, tally board and bunting move into view and clear of the
  HUD, the booths are painted plywood with notices and the board a chalkboard with tally marks (`view/hallPaint.ts`),
  and the spectator stand is packed tighter up to the booths.
- The Rooftop gets a lived-in skyline layer: the terrace and the neighbouring roofs show painted lit facades with warm
  windows (`view/facadePaint.ts`), the parapet gets piers and a festoon of bulbs hangs on poles over the crowd
  (`view/rooftopDressing.ts`).
- The host closes a guest's half-open connection whose data channel never opens in time, and mid-match it turns
  away any newcomer that is not a dropped guest with its ticket.
- The online flow is split so each part has room under 500 lines: `onlineRoomCore.ts` (lobby, offers, matches,
  drops), `onlineFlow.ts` (menu, host, join, quick match, rejoin) and `onlineConnect.ts` (the PeerJS connect calls);
  the online tests share `onlineTestKit.ts`. The web build is 2.86 MB gzip (budget under 5).

### Fixed
- A hit's skid dust stays low along the floor in small puffs, instead of large pale clouds that smeared across the
  fighters' legs.
- In the left-handed touch layout Player 1's power meter moves to the bottom-right corner, which touch screens leave
  empty, so the Kick and Punch buttons no longer cover it (`ui/touchStyles.ts`).
- The floor marker under Player 2's fighter is now a diamond point, so it no longer differs from Player 1's
  triangle point by colour alone.

## [0.35.0] - 2026-12-24

### Added
- Ten spectator bodies in place of four: crowds now mix average and heavy builds, clappers, long coats and one-armed
  cheers, picked per seat from the look's new `body` value (`spectatorBodies.ts`; brawl-spectator-kit 1.1.0).
- Painted floor and back-wall tiles from the store's `brawl-surface-atlas` (`surfaceTiles.ts`, `surfaceAtlas.ts`):
  each arena's floor pattern gives way to its painted tile once the atlas loads (the Studio's plain floor becomes
  stage boards), and the Chamber, Trading Floor, Studio and Gallery back walls get panelling, slats, acoustic flats
  and damask; the procedural floors stay as the fallback.

### Changed
- Store pin v0.26.0 to v0.31.0, with `brawl-surface-atlas` added; the web build is 2.85 MB gzip (was 2.70, budget under 5).

## [0.34.0] - 2026-12-23

### Added
- Look pass 6 captures in `docs/review/look-pass-6/` and the round-5 review in `docs/review/look-pass-5/review.md`.
- Soft contact blob shadows under every fighter.
- The round-6 review in `docs/review/look-pass-6/review.md`.
- A dark backing plate behind each team's HUD block, so set screens never run through portraits and bars.

### Changed
- Stage props come from utku-assets v0.26.0, whose roof and trading-floor props carry JPEG textures instead of
  PNG: the download falls from 7.0 MB raw (5.18 MB gzip) to 4.6 MB raw (2.70 MB gzip), within the 5 MB budget, with
  the same geometry and look.
- Team fights spread each pair to its own side along the fight axis, with tighter depth lanes and a closer, tighter team
  camera.
- The player marker is a small flat arrowhead on the floor on the camera side of the fighter; the team ring is thinner.
- Every team floor ring is round; teams B, C and D are told apart by 4, 3 and 2 dashes instead of polygon outlines.
- Dark suits and the crowd's darkest colours are lifted so bands and lapels read; the fight stance is wider and upright.
- Indoor fog recedes the back walls more; Rooftop haze is thinner; more lit skyline windows and larger Gallery paintings.
- The dev lineup is pushed in and staggered.
- Art direction: the fighting floor stays clear of props; near-edge props are required in wide and team framings only.

- Look pass 5 shots and counts in `docs/review/look-pass-5/`.
- Crowd: an ink outline on every spectator (an instanced hull per layer), a wider spread of builds and heights, a turn
  toward a neighbour or the fight, and a crowd at the rail of a lower terrace behind the Rooftop slab, in view of the
  team camera.
- Authored floors: stained concrete on the Rooftop, veined marble in the Gallery and scuffed carpet tiles on the
  Trading Floor (`src/view/floorPatterns.ts`).
- The Chamber's bench backrests and brass rails, and pilasters on its upper wall; the Gallery's attic, coffered ceiling
  with a skylight and a varied picture hang in place of the red void.
- A near layer at the walled arenas' front edge (`src/view/nearLayer.ts`): despatch boxes, low desks, plinths with
  urns and floor lights.
- Team fights: each fighter holds its own depth lane, in the same order on both sides, and the team camera keeps a
  4.5 m minimum spread at a lower 20 degree pitch.
- Skyline towers each take their own tone and a stepped, spired, domed or flat crown, with a haze lift at street level.
- Look pass 4 review: blind-review medians 3/3/3/3/2/3/5 in `docs/review/look-pass-4/review.md`.
- Spectators from the asset store's `brawl-spectator-kit` (utku-assets v0.16.0): varied seated and standing people with
  faces, hair or hats, calm or cheering, an idle bob and reactions to hits and knockouts; traders on the Trading Floor
  and onlookers on the Rooftop's neighbouring roofs. Without the store files the capsule crowd stays.
- CPU spacing: pairs meet side-on in their rival's depth lane and teammates keep apart (`src/ai/spacing.ts`).
- A fighting stance, strike overshoot and a hit recoil pose; a 70 ms impact freeze on landed hits offline.
- Outlined spark stars in the hitter's team colour on every hit.
- The Rooftop's painted sunset sky and the Grand Gallery's paintings, rope line and busts (`src/view/gallerySet.ts`).
- `docs/review/look-pass-3/review.md` (round-3 review medians) and round-4 shots in `docs/review/look-pass-4/`.
- Sculpted fighter bodies from the asset store's `brawl-fighter-kit` (utku-models): lofted torsos per costume cut
  (suit, coat, sports kit, toga, plain) with lapels, shirt fronts, buttons, stripes and sashes as flat shapes, shaped
  sleeves, modelled fists, shoes, boots and trainers, and a neck socket the head card sits on. Each piece is stretched to
  the fighter's build and painted in the fighter's colours by role; without the store files fighters keep the
  primitive body.
- An inverted-hull ink outline on every fighter, an even few pixels thick at any distance.
- `docs/review/look-pass-2/review.md` (round-2 review medians) and round-3 shots in `docs/review/look-pass-3/`.
- Stage props from the asset store: `store-assets.json` pins utku-assets v0.14.0 (rooftop AC unit, water tank, vent,
  mast and railing; trading desk with three monitors and an office chair; the fighter kit), and `npm run assets:fetch` copies them into
  `public/utku_assets/`. The deploy script fetches them before building.
- The Rooftop: lower neighbouring roofs dressed with the store props, a painted helipad and a sunset skyline painted in
  two layers that the fog fades, in place of the grey box buildings.
- Worn floors with painted lines on the Rooftop and the Trading Floor (edge grime, skid scuffs, chipped paint).
- `docs/review/look-pass-1/review.md` (round-1 review medians) and round-2 shots in `docs/review/look-pass-2/`.

### Changed

- Fog starts at 8 m in a haze lighter than the walls (14 m on the Rooftop) and the vignette is 0.42, so back walls
  fall off behind the fight.
- Head cards draw after the impact stars, so a star never covers a face.
- Fighter toon bands are crisper (shadow 0.52) and white kits are held under a paper ceiling so their bands show.
- The key legend sits between the power meters and fades after 7 s.
- The lineup scene's camera is lower and closer, and its fighters alternate fighting and signature stances.
- The arcade HUD: mirrored framed health bars with a lagging damage segment, square portraits, gold outlined timer
  digits over a flashing KO badge and segmented power meters in both bottom corners; every banner uses the gold callout
  style.
- Dark costume colours lift to a lighter charcoal; jersey shorts are split per leg; the robe is a straight long robe;
  head cards are smaller; indoor fog starts nearer.

- Every fighter surface shares one three-band toon ramp, so a fighter is one merged skinned mesh plus its ink hull;
  the rim light is thinner and weaker, so the vinyl sheen is gone.
- The 1v1 camera is lower (about 15 degrees) and closer; team fights frame wider and look down more steeply, so
  fighters at different depths stay apart.
- Hit sparks are bigger, warmer, last about half a second and draw over the fighters.
- The Trading Floor's paper slips all lie on the floor; none hang in the air.
- The review's Chamber shot is taken on the FIGHT! callout, and the Trading Floor shot on the frame a punch lands.
- Each fighter's parts are merged into one or two skinned meshes driven by the same pivots, so every fight shot is
  under the 300 phone draw-call budget.
- The Trading Floor's desks and chairs are the modelled store pieces, with the live candle charts on their screens.
- Thicker ink outlines (about 3.5 px), a stronger rim light and near-black costumes lifted so outlines and bands read.
- Head cards that stand close on screen are nudged apart; special callouts sit in a fixed upper band with a bolder
  gradient letter.

- Drawn-fighter look: ink outlines, three-band toon shading on fighters and crowd, a paper-white sticker border and
  rim on head cards, and a lower, closer match camera; review shots in `docs/review/look-pass-1/`.

### Added

- `docs/review/baseline-arcade/review.md`: blind baseline review against the owner's references, medians of three reviewers.

### Added

- `npm run review`: the engine's `utku-review` takes the four fixed review cameras headless from the plan
  `scripts/review/review.json`, with the same pinned clock, seed, clicks and punches as before, plus a frame-rate run per
  camera and per-frame draw calls and triangles. A new arcade baseline is in `docs/review/baseline-arcade/`.

### Changed

- Art direction (`docs/art-direction.md`) rewritten against the owner's references: the 3D brawl and its gameplay stay,
  and the look moves from a toy diorama to an arcade fighter presentation (outlined, banded-shaded figures, painted
  layered stages with reacting spectators, the classic fighting-game HUD and callouts, a lower front camera).

### Removed

- `scripts/review/capture.mjs`, replaced by `npm run review`.

## [0.33.3] - 2026-12-15

### Added

- Art direction (`docs/art-direction.md`): the polished stylized toy-diorama look, the palette per arena, budgets,
  camera rules, the four fixed review cameras and what "basic" looks like for this game.
- Review capture script `scripts/review/capture.mjs`: drives the dev server in headless Chromium with a pinned clock
  and random seed and saves the four review cameras plus a frame-rate sample.
- Baseline screenshots and an independent baseline review in `docs/review/baseline/` (no look changes).

### Changed

- Engine v0.19.0 (was v0.17.3). Only the pin moves: the game uses none of the new modules yet, so nothing looks or
  plays differently. The download grows by about 34 kB gzip, because the engine's entry now imports the glTF, EXR and HDR loaders.
- CLAUDE.md points to the studio standards in utku-games/gaming-hq (visual bar, feedback loop, asset pipeline).
- `techdebt.md` reviewed at 0.33.2: engine pin v0.17.3 in the audio mixer item and the vendor chunk re-measured.

## [0.33.2] - 2026-12-10

### Removed

- Dependabot (`.github/dependabot.yml`); dependency updates are manual, as described in `docs/development.md`.

## [0.33.1] - 2026-12-10

### Changed

- Engine v0.17.3 and `three` 0.187.0 (was engine v0.17.1 and `three` 0.186).

## [0.33.0] - 2026-12-07

### Added

- Ads between matches on CrazyGames and Poki: before every local match except the first of a visit the game asks the
  portal for a commercial break (Poki `commercialBreak()`, CrazyGames midgame ad), at most one a minute after any ad,
  behind the control-free ad screen; online, replays and Training never get one. A failed or skipped break simply
  starts the match. The web site and itch.io have no ads.

### Changed

- Maintenance: `vite` 8.4.1, `vitest` and `@vitest/coverage-v8` 5.1.2, `@types/node` 24.19.4. `three` stays on 0.186
  until the engine accepts 0.187. Brawl and Party moved from `GameApp` into `src/game/brawlFlow.ts`.
- The Trading Floor's set and screens are now tested (a recording fake canvas under jsdom checks the drawing, the
  ticker and paper animation, the disposal, and that nothing but falling paper stands on the fighting floor), and the
  coverage floors are raised to statements 73, branches 68, functions 69 and lines 75 percent.
- The Trading Floor is rebuilt as a stock exchange: a big "Ballot Exchange" board with a candlestick chart, a
  scrolling LED ticker of parody symbols across the wall, two side boards, a row of trading desks with chart monitors
  and chairs, a gold bull and a bronze bear statue beside the floor, and paper slips drifting down and lying around the
  edge. It is set dressing only; the fight is unchanged. Arenas now return an `ArenaScene` with a per-frame animation.

### Fixed

- Saved best Story scores are validated when the save loads (`src/game/saveBest.ts`): broken or old entries are
  dropped instead of reaching the Story screens.
- A save that is valid JSON but not an object (for example `null`) no longer stops the game before the title screen;
  it loads as a fresh save.
- A portal ad that never calls back no longer leaves the game stuck on the "Ad playing" screen: the request gives up
  after 10 seconds without a start, or 90 seconds after the start, and the run ends like a declined ad
  (`src/portal/adTimeout.ts`).
- The Bungee title font is bundled with the game (`@fontsource/bungee`, SIL Open Font Licence) instead of loaded from
  Google Fonts, so CrazyGames and Poki builds and offline play show it instead of Arial Black. The credits screen
  names the font and its licence.

## [0.32.6] - 2026-12-07

### Fixed

- README status and the itch.io page text said 57 fighters and four arenas; the game has 60 fighters (four
  Story bosses and six Specials included) and five arenas, and the status line now lists every mode.

## [0.32.5] - 2026-12-07

### Added

- itch.io page kit in `docs/store/`: the description, tagline, tags and project settings to paste (`itch.md`), a
  cover image and six 1280 x 720 screenshots captured from the live 0.32.4 build.

## [0.32.4] - 2026-12-07

### Fixed

- Presses lost on fast screens: on displays faster than 60 Hz (120 Hz phones and laptops) the controls are read on
  frames that run no simulation tick, and a Punch, Kick, Special, Taunt or Swap pressed on such a frame was dropped,
  about half of all taps. Presses are now kept until the next tick (`src/game/pendingFrames.ts`). In a browser test,
  a Special tapped during a punch fired 10 times out of 10, against 3 out of 5 before.

## [0.32.3] - 2026-12-07

### Fixed

- A Punch, Kick or Special pressed while the fighter is still busy (finishing a move, stunned, just swapped in) is no
  longer lost: it is remembered for 0.15 seconds and fires as soon as the fighter can act. Taps on a lit SPECIAL
  button used to be ignored this way, most often on phones.
- Phones in landscape: the SPECIAL button label uses the compact size like the other buttons, and the title menu's
  settings row spans both columns so the Credits button no longer stretches.

### Changed

- Replay link format version 2: links recorded before the press buffer would play out differently, so they are
  rejected with the "made with another version" message.

## [0.32.2] - 2026-12-07

### Changed

- Engine pin `@utku/engine` v0.17.0 -> v0.17.1 (an engine docs release: its tech-debt file; no code change).

## [0.32.1] - 2026-12-07

### Fixed

- `docs/online-relay.md`: TURN values go in a local `.env.local`, because `npm run deploy` builds locally and uploads the result, so Vercel's Environment Variables are never read.

## [0.32.0] - 2026-12-04

### Added

- Continuous integration (`.github/workflows/ci.yml`): typecheck, tests with coverage floors, the web build and the
  three portal builds on every pull request into `develop` or `main` and by hand; actions pinned to commit SHAs,
  read-only token, superseded runs cancelled. The private engine is installed with the `ENGINE_READ_TOKEN` secret
  (owner step in [docs/development.md](docs/development.md)).
- `npm run test:coverage`: v8 coverage over every `src` and `scripts` module with floors just below the measured
  totals (statements 70, branches 67, functions 67, lines 71 percent).
- Dependabot: weekly npm updates (minor and patch grouped, `three` included) and monthly GitHub Actions updates.
- `npm run engine:check` prints how many engine releases the pin is behind; the bump procedure is in
  [docs/development.md](docs/development.md).
- `.nvmrc` (Node 25.2.1, used by CI) and an `engines` field (Node 22.18 or newer, for the native TypeScript scripts).

### Changed

- Engine `@utku/engine` upgraded from v0.6.0 to v0.17.0 (all additions; no game code changes needed).

### Security

- `sharp` (face pipeline, dev only) upgraded from 0.34.5 to 0.35.6, resolving the high severity libvips, libheif and
  librsvg advisories; `npm audit` now reports no vulnerabilities. All 60 faces re-render pixel for pixel the same.

## [0.31.0] - 2026-12-04

### Added

- Portal builds: `npm run build:itch`, `npm run build:crazygames` and `npm run build:poki` build the game with relative
  paths and without the offline service worker, check the output, zip it with `index.html` at the root and print a
  size report against each portal's documented limits. CrazyGames and Poki builds carry their SDK (injected at build
  time, never in the web site build) and drop Google Fonts; online play is hidden on CrazyGames and Poki, and share
  buttons on every portal. See [docs/portals.md](docs/portals.md) for each portal's requirements and the upload steps.
- Portal integration: loading and gameplay start/stop events around matches, pauses and results, a celebration for a
  won Story run on CrazyGames, and audio muted during ads and when CrazyGames asks for silence.
- Rewarded Story continue (CrazyGames and Poki only): after the last life of a Story run is lost, the player may watch
  one ad for one extra life and retry the same fight, once per run. Declining or a failed ad ends the run as before.

### Changed

- The Story menu flow moved from `GameApp` into `src/game/storyFlow.ts`.

## [0.30.0] - 2026-12-04

### Added

- Offline play: production builds include a service worker that caches the game, its icons and manifest and every
  face image, so after one online visit the game (also when added to the home screen) starts without a connection and
  loads from the cache on later visits. Page loads still try the network first, so new versions arrive. Online play,
  PeerJS and other sites' requests are never cached. See [docs/offline.md](docs/offline.md).
- "Update available" banner: when a new version has been downloaded, the menus offer Reload or Later. It never
  appears during a match, replay or Training session, so a reload never interrupts one.
- Offline, the Online menu says that online play needs an internet connection, and hosting, joining or opening an
  invite link stops at once with that message instead of waiting for a connection timeout.

## [0.29.0] - 2026-12-04

### Added

- Audio settings screen, opened from the title screen's settings row and from the pause menu: separate Music and
  Effects volume sliders (0 to 100% in steps of 10), the Sound On/Off master mute and a Subtitles switch. The sliders
  work with the mouse, touch, keyboard (left and right arrows) and gamepad (D-pad or stick left and right), have
  spoken names and values, and announce each change. Every change is saved and heard at once.
- Subtitles (off by default): during a fight, each finisher and signature special call-out also shows as a short
  caption naming the fighter ("Barack Obama: Mic Drop!") above the power bars, clear of the health and meter areas.
  At most two captions show at once, a repeat refreshes its caption, and Reduced motion turns their slide-in off.

### Changed

- Music and sound effects play through their own gain buses (`src/audio/audioMixer.ts`, built from the engine's
  exported music sequencer and synth primitives) instead of the engine `SynthAudio`, whose single master volume could
  not set them apart. At full volume the mix is the same as before.
- The title screen's Sound On/Off toggle is now the master mute over both volumes. Older saves keep their choice:
  sound off stays muted and sound on stays on, with both volumes at 100%.

## [0.28.0] - 2026-12-04

### Added

- Accessibility pass for the menus: every menu screen works with the keyboard (arrows, Enter or Space, Escape for
  Back, Tab) and a gamepad (D-pad or stick, A or X to confirm, B for Back), with a clear focus ring. Arrows move by
  row and column in the fighter, league and rivalry grids. Focus starts on each screen's first control and returns
  to the control you left when you come back to a screen (until the next match).
- Screen reader support in the menus: screens are named regions (overlays are modal dialogs), choice rows (team size,
  difficulty, items, arena, online mode) are named groups with pressed states, the Sound and Reduced motion toggles
  report their state, and fighter, league and rivalry cards and icon-like buttons (-, +, P2/CPU) have full spoken
  labels. A polite live region announces screen changes, picked options, lobby seats and status, share results and
  result screens.
- Reduced motion setting on the title screen, saved with the other settings and defaulting to the system's
  prefers-reduced-motion: it tones hit flashes down, turns screen shake, the finisher zoom and slow motion off, skips
  the slow-motion knockout replay and swaps the HUD's zooming banner for a fade.
- Team markers that do not rely on colour: each side has a shape and letter as well as a colour (A blue circle,
  B red square, C cyan triangle, D gold diamond), on the floor ring under every fighter, in the HUD and in the Brawl
  and Party setup. HUD rows of player-controlled fighters show a P1 or P2 tag.
- `docs/accessibility.md` describes what is supported and the known gaps.

### Changed

- The third team colour (Party) is cyan instead of green, so all four team colours stay apart under protanopia,
  deuteranopia and tritanopia; a unit test checks the palette's simulated colour distances.

## [0.27.0] - 2026-12-04

### Added

- Training on the title screen: pick a fighter and practise on a dummy (the Pig) that never ends the match: the clock
  stays full, both fighters heal once they recover from a combo, and a hit that would knock out lands on full health
  instead. The dummy can stand, block, walk back and forth or fight back as the CPU. A bar over the fight shows the
  dummy mode, the last combo's hits and damage and a Moves button; the pause menu (Esc or P, Start, or the on-screen
  pause button) opens the move list, switches the dummy, fills the power meter to try the finisher, restarts or quits.
- Move list: every fighter's basics, kit moves, signature special (with its mechanic in one line) and finisher, with
  the inputs for the active Controls setting (keyboard keys, gamepad buttons or touch buttons). It is built from the
  data the fight uses and is also offered by the pause menu of the other modes.

### Changed

- The README's kit and special mechanic tables moved to `docs/moves.md`; the gamepad and touch button names now come
  from one table each (`PAD_ACTIONS`, `TOUCH_LABELS`) shared by the controls and the move list.

## [0.26.0] - 2026-12-04

### Added

- Shareable replays: every local fight (Brawl, Party, Rivalry Battles and the Daily Challenge) is recorded, and its
  result screen has a Share replay button that sends a `?replay=` link. Opening the link replays the whole fight in
  the deterministic simulation from the recorded controls, with play/pause, speed (1x, 2x, 0.5x) and restart. The
  link holds the match setup and each player's controls (run-length coded, about 1500 characters for a 60-second
  keyboard fight and 2300 for 99 seconds); a fight too busy for the 6000-character link budget says so instead of
  sharing a broken link, and a damaged, cut-short or other-version link shows an explanation. Local fights now round
  the player's stick to 1/8 steps so the recording replays exactly.

## [0.25.0] - 2026-12-04

### Added

- Daily Challenge on the main menu: one fight per UTC day, the same for every player (fighter, one or two CPU
  opponents, arena, twist, CPU difficulty, items and seed all come from a hash of the date). The result is scored from
  the win, health kept and time left (a loss scores the damage dealt), today's best is kept in local storage and a new
  day starts fresh, and the Share button sends a card with the date, matchup and score. `?daily=<date>` links open
  the Daily Challenge (always today's).

## [0.24.0] - 2026-12-04

### Added

- Configurable online servers: the PeerJS signalling server (`VITE_PEER_HOST`, `VITE_PEER_PORT`, `VITE_PEER_PATH`,
  `VITE_PEER_SECURE`, `VITE_PEER_KEY`), the ICE server list (`VITE_ICE_SERVERS`) and a TURN relay (`VITE_TURN_URL`,
  `VITE_TURN_USERNAME`, `VITE_TURN_CREDENTIAL`) are read at build time, so players on strict networks can connect
  through a relay. With nothing set the game uses PeerJS's defaults as before; a malformed value logs a warning and
  falls back to them. `.env.example` lists every variable and `docs/online-relay.md` explains how to run coturn, use a
  hosted TURN service or self-host the signalling server.
- A connection that never opens (signalling server or data channel silent past its time limit) now ends with a
  message that strict office, school or mobile networks can block connections, instead of waiting forever.

### Changed

- A join whose data channel does not open in time now reports the strict-network message instead of "No room with
  that code"; an unknown code is still reported as before. `.env` and `.env.*` files are gitignored.

## [0.23.0] - 2026-12-04

### Added

- `techdebt.md` with open debt and ten improvement ideas.
- Online rooms for up to four players: the host picks 1v1, 2v2 or a Party of three or four in the lobby, and up to
  three guests join with the room code in join order (the first guest always faces the host). Free slots are CPU
  fighters at Normal difficulty. Each guest controls only its own fighter and every guest sees the host's fight.
  The lobby opens as soon as the room does, shows the code, invite button and every slot, and disables the modes
  that cannot seat everyone already in the room; a guest arriving at a full or fighting room is told so.
- Online 2v2 and Party: a guest who leaves or loses the connection mid-match hands its fighter to the CPU and the
  match goes on for everyone else; in the lobby the seat frees up. When the host leaves, every guest returns to the
  online menu with a message. The fight holds while any guest's page is hidden. A 1v1 room behaves as before.

### Changed

- Online play needs every player on this version (protocol 7): rooms add seat, roster, mode and group start messages.
  A 1v1 still uses the same start message. In online matches each player keeps their own fighter (no Swap).

## [0.22.1] - 2026-11-27

### Fixed

- The controls legend shows both players' keys in local two-player matches (Player 2: arrows with comma, period,
  slash, right Shift, semicolon and quote), and notes that the second gamepad drives Player 2. Online matches keep
  one line for the player on this device.

## [0.22.0] - 2026-11-27

### Added

- Controls setting on the title screen: Auto, Touch, Keyboard or Gamepad, remembered between visits. On desktop the
  on-screen buttons no longer cover the fight; a small legend shows the keys (or gamepad buttons) instead. Auto follows
  the device used last, so picking up a gamepad or tapping the screen switches it during a match.

## [0.21.0] - 2026-11-27

### Added

- Signature specials: every fighter has a named special on the Special button (the old Finisher button, key I,
  gamepad Y), recharging for 6 seconds after use. Seven mechanics play differently: a guard-draining bite, a knockdown
  bull rush, a leap slam that lands all around, a multi-hit tornado, a counter stance that turns an attack back on the
  attacker, a push-back shockwave and a grab that goes through a block. The special's name is announced when used, and
  the CPU uses specials too.

### Changed

- The Finisher button is now the Special button: it fires the signature special, and with a full meter the Finisher as
  before (the touch button then reads FINISH).
- Online play needs both players on this version (protocol 6).

## [0.20.0] - 2026-11-27

### Added

- Directional moves: Punch or Kick while moving toward the opponent performs a charge move (flying punch, headbutt,
  shoulder charge, dropkick, bicycle kick, slide kick), and while moving away an evasive move (uppercut, spinning
  backfist, backflip kick, spin kick). Charge moves dash in and hit harder, evasive moves back off while they swing,
  dropkicks and slide kicks knock down. Each fighter gets one of four kits (Bruiser, Acrobat, Brawler, Trickster)
  from their stats, and the CPU uses them too. Flips and spins are animated.

### Changed

- Online play needs both players on this version (protocol 5), since matches now stream the new move kinds.

## [0.19.0] - 2026-11-27

### Added

- The Chamber is a full room: a seated crowd of members on the benches (drawn as two instanced meshes, so it costs two
  draw calls), a carved Speaker's chair with a green cushioned back and gold crest, wood panelling with a gold rail, tall
  bright windows and glowing brass wall lamps.
- The Grand Gallery has a dark wood dado below its paintings.

## [0.18.0] - 2026-11-27

### Changed

- Fighters are glossy vinyl toy figures (hands and neck in skin) instead of matte plastic, using the engine's surface
  presets (utku-engine 0.6.0).
- Arenas use real surfaces: wooden planks in The Chamber, polished marble tiles and columns in The Grand Gallery, a
  satin-gloss grid floor on The Trading Floor, a glossy studio floor, paving on The Rooftop, and gold metal trim. Screens
  and tickers glow in saturated colour. Each arena shares one small set of materials.
- Upgraded utku-engine to 0.6.0. Its quality governor now takes back a step down that does not speed frames up.

## [0.17.0] - 2026-11-24

### Fixed
- Arena lighting: the sun now shines from each arena's own direction, so fighters and props cast real shadows.
  Before, the game never aimed the sun, so it shone straight down from just above the floor and fighters cast no sun
  shadows.

### Changed
- Sharper, softer-edged shadows sized to the arena, a gentle colour grade (a little more colour and contrast, darker
  corners), a faint rim light that lifts fighters off the dark backdrops, and a higher bloom threshold so white walls
  and statues no longer glow (`src/view/renderLook.ts`).
- Engine updated from 0.2.0 to 0.5.0, now installed from `utku-games/utku-engine`. The new render features are
  opt-in, so the game looks the same: lineup screenshots match the previous build.

## [0.16.0] - 2026-11-14

### Added
- Full screen on phones and tablets: the first tap hides the browser's bars where the browser allows it (Android,
  iPad), and a Full screen button on the title does the same or, on iPhone, explains Add to Home Screen.

### Changed
- The fight camera keeps fighters out of the areas the health bars and touch buttons cover, so nobody fights hidden
  under the Punch button on a landscape phone or behind the controls in portrait. Portrait screens get a wider camera
  view and may pull back far enough to show the whole arena width.
- Short landscape phones get a compact layout: a two-column main menu that fits without scrolling, slimmer health
  bars and smaller fight buttons. Result and pause overlays that do not fit now scroll from the top instead of
  cutting off their first lines.

## [0.15.0] - 2026-11-14

### Changed
- Online: when a player switches away mid-fight, the fight holds (timer included) and both screens say
  "OPPONENT AWAY" until they return, instead of the absent fighter standing still and taking hits.
- Online: the host's Start now waits for the guest to confirm from the lobby, so a guest who opened the fighter
  list at the same instant is never pulled into a fight. Online protocol version 4: both players need the update.

### Fixed
- The Rooftop: on the tick a fighter's hitstun runs out, the rest of that tick's knockback still carries them
  (and can still ring them out) instead of being clamped back.

## [0.14.0] - 2026-11-14

### Changed
- Online: switching apps on a phone or hiding the tab no longer ends the game after 8 seconds. The page tells the
  other player it is away, which then waits up to two minutes, and a page whose own timers were frozen starts a fresh
  window when it comes back instead of blaming the other side. A real drop still shows "Connection lost" in seconds.
- Online lobby: the host cannot start while the guest is choosing or changing fighter.
  Online protocol version 3: both players need the updated game.

## [0.13.0] - 2026-11-13

### Changed
- Online: both sides ping once a second, so a phone that loses signal or a frozen tab shows "Connection lost"
  after 8 seconds instead of hanging. The host can start a rematch only once the guest is back in the lobby
  (the lobby says so while waiting). The guest checks every streamed fight state in depth before drawing it.
  Online protocol version 2: both players need the updated game.

### Fixed
- The goat and camel faces no longer carry background patches (the goat's white body behind its horn, a second
  camel beside the first): the face pipeline takes hand-drawn erase polygons per face.
- Phone HUD with four sides: health bars split two per side instead of one and three, rows shrink when a column
  holds more than two fighters, and the touch pause button sits under the timer so no health bar covers it.
- The Rooftop: a fighter left teetering past the wall line after a hit stays where the knockback left them instead
  of snapping back inside; they still cannot walk off.

## [0.12.0] - 2026-11-13

### Added
- Online 1v1 (beta): play a friend on another device. One player hosts a room and shares its five-character code
  or an invite link (`?join=CODE`); the other joins. In the lobby both pick fighters and the host picks the arena
  and items, then starts the fight; after each fight both return to the lobby. Connections are peer-to-peer
  (WebRTC through PeerJS and its free public signalling server); the host runs the fight and streams it to the
  guest, so a phone and a laptop always see the same fight. Leaving or closing the page tells the other player.

## [0.11.0] - 2026-11-13

### Added
- Sharing: every result screen (Rivalry Battles, Brawl, Party and the end of a Story run) has a Share button. On
  phones it opens the share sheet with a result card image (the fighters' faces, the winner ringed in gold, the
  headline and the parody disclaimer); on desktops it copies the message and link and saves the card image.
- Challenge links: `?rivalry=<id>` opens that rivalry's side picker, and `?duel=<fighter>~<fighter>` opens a
  one-on-one Brawl setup with those two fighters. The rivalry side picker has a Share challenge button, and a
  shared one-on-one Brawl result links to a rematch. Unknown fighters, bosses and broken links open the title.

## [0.10.0] - 2026-11-13

### Added
- Music: a menu theme and one song per arena (a march for The Chamber, an electronic run for The Trading Floor, a
  waltz for The Grand Gallery, disco for The Studio and rock for The Rooftop). Fights start calm, drive during the
  fight and peak in the last 15 seconds or when a side is close to defeat. The Sound toggle mutes music too.
- Unlocks: each league's boss (Churchill, Rockefeller, Napoleon, Schwarzenegger) becomes playable in Brawl and Party
  once you win that league's story; locked bosses show greyed out with a hint, and the victory screen announces the
  unlock.
- Trophies: a new title-menu screen with leagues won, rivalries settled and bosses unlocked.

## [0.9.0] - 2026-11-13

### Added
- Three more Specials: Larry the Cat (Downing Street's Chief Mouser), a bull and a chicken that throws eggs.
- Three more Special Edition matchups: The Chief Mouser (Keir Starmer vs Larry), Bull Market (Warren Buffett vs the
  bull) and Free Range (Gordon Ramsay vs the chicken).

### Changed
- The face pipeline also accepts photos under the "OGL v1.0" spelling of the UK Open Government Licence.

### Fixed
- Beyoncé's face now comes from a clean, front-facing photo (no microphone over her mouth).
- Caesar's laurel is a wreath of leaves from temple to temple instead of a ring above his head.
- The health bars rewind with the knockout replay instead of showing the end of the match.
- The face pipeline fetches a fighter's photo again when its source file changes, instead of reusing the old one.

## [0.8.0] - 2026-11-13

### Added
- Party: a free-for-all mode for three or four fighters, each on their own side in their own colour (blue, red,
  green, gold); the last one standing wins, or the healthiest at time over. Items, hazards and every arena are
  available, including The Rooftop for ring-outs.

### Changed
- The Brawl and Party result screens offer "Change setup" instead of "Change teams".

### Added
- The Rooftop: a new Brawl arena, an open platform above the city with no walls. Hard hits near the edge knock
  fighters off for a ring-out, which counts as a knockout; walking never takes anyone over.

## [0.7.0] - 2026-11-13

### Added
- Brawl items: briefcases, gavels and money bags appear on the floor; walk over one to pick it up and Punch to throw it.
- Brawl hazards: a cartoon anvil drops where a red ring warns, knocking down anyone underneath on either team.
- A Brawl setup toggle for items and hazards (on by default; Story and Rivalry Battles stay without them).
- Flying knockouts: a knockout from a finisher or an anvil launches the loser into the air with a spin.
- Knockout replay: the last seconds before the final knockout play back in slow motion; attack buttons skip it.

### Changed
- David Cameron, former UK prime minister, joins the Politicians and takes the pig matchup in the Special Edition
  (now The Pork Barrel). James Cameron, added by mistake, leaves the Celebrities.

## [0.6.0] - 2026-11-13

### Added
- Rivalry Battles: a new mode of one-on-one grudge matches in two sections. Rivalries include The War of the
  Currents (Edison vs Tesla), The Tariff Tussle (Trump vs Xi), The Cage Match (Musk vs Zuckerberg), The Space Race,
  The Garage Rivals, The Rematch, Question Time, The G.O.A.T. Debate and The Feud. The Special Edition has The G.O.A.T.
  Summit (Shehbaz Sharif vs a goat), Pigtanic (James Cameron vs a pig) and The Desert Derby (Erdoğan vs a camel).
- Rivalry twists: Blackout (flickering lights), Turbo (faster fighters) and Heavy Hitters (harder hits).
- The rivalry title opens each rivalry fight; won rivalries are saved as settled.
- The title screen's controls hint now lists the Taunt keys.

## [0.5.0] - 2026-11-13

### Added
- Six new fighters in the existing leagues: Benjamin Netanyahu, Ali Khamenei, Xi Jinping, Shehbaz Sharif and
  Recep Tayyip Erdoğan join the Politicians, and Thomas Edison (throwing light bulbs) joins the Legends.
- A Celebrities story league with its own arena, The Studio: Taylor Swift, Beyoncé, Cristiano Ronaldo, Lionel Messi,
  Dwayne Johnson, Snoop Dogg, Lady Gaga, Gordon Ramsay, Keanu Reeves, James Cameron and Kim Kardashian, with
  Arnold Schwarzenegger as boss.
- Specials for Brawl: a goat, a pig and a camel.
- New costume pieces (sports jersey, fur, phone) and thrown footballs, light bulbs and frying pans.

## [0.4.0] - 2026-11-13

### Added
- Signature finishers: every fighter's finisher now has a style. Smash hits hard in a wide arc, Rush dashes through
  everyone in its path, Throw sends a themed projectile flying (Newton's apple, Musk's rocket, Tesla's lightning bolt,
  Mozart's music note and more), and Quake slams the ground to hit everyone nearby.
- Taunt: a new button (H, ;, gamepad B, on-screen Taunt). A taunt that ends without being hit earns power.
- Personal gestures: each fighter has one (Churchill's V sign, Merkel's hand diamond, Mozart conducting, Napoleon's
  salute and more), shown in the match intro, while taunting and as their win celebration.
- Quake shockwaves, rush dust trails, and new throw, taunt and power-up sounds.

### Changed
- Gamepad B is now Taunt; Y stays Finisher.
- The match intro is a little longer so every fighter can show off.

## [0.3.0] - 2026-11-13

### Added
- Every fighter has their own body type (average, tall, lanky, short, round or stocky) and costume: suits, frock
  coats, a toga, gowns, a lab coat, a parka, hoodies and more, with neckwear, hats and a signature hand prop such as
  Lincoln's top hat, Napoleon's bicorne and sword, Churchill's homburg and cigar, and Sanders' mittens.
- Costumes flash on hits, swing with punches and stay on through knockouts.
- A development lineup page (`lineup.html`) to check every fighter's costume side by side.

## [0.2.3] - 2026-11-13

### Fixed
- Heads are solid again: each head's geometry is now cut to the face's own silhouette, so ambient occlusion sees the
  real head shape without the see-through look or a square behind it.

## [0.2.2] - 2026-11-13

### Fixed
- Story mode: the third lost fight now ends the run and shows the score; before, "See score" started a hidden
  fourth fight. Continues are shown as lives.
- No more dark square behind the photo heads: the ambient-occlusion pass skips the head cards.
- Heads are cut along the face outline: necks, collars and raised shoulders are removed, and hair tapers into the face.

## [0.2.1] - 2026-11-13

### Fixed
- Photo heads no longer show a faint square around them: near-transparent pixels are cleared and the head uses a
  hard cut-out edge.
- Necks and collars are cut away along each face's detected jawline instead of a straight line under an estimated chin.

## [0.2.0] - 2026-11-13

### Added
- Photo heads are now background-free sticker cut-outs with a white outline that always face the camera.
- Live facial expressions: fighters wince and squash when hit, shut their eyes under circling stars when knocked out
  or dizzy, and grin when they win.
- End-of-match poses: winners cheer with pumping fists and jumps, the losing side slumps.

### Fixed
- Knocked-out fighters now fall to the floor and stay down, including the final knockout of a match.
- The camera keeps knocked-out fighters in view after the match ends.

## [0.1.0] - 2026-11-13

### Added
- Project scaffold: Vite, TypeScript and Three.js on the shared `@utku/engine` v0.2.0.
- Arena bounds with a tested clamp shared by the simulation and the view.
- Vercel deploy script, harness config, architecture contract and roadmap.
- Deterministic team fight simulation for 1v1 up to 4v4: punch, kick, defend (no damage, drains guard),
  guard breaks, combo knockdowns, a power meter and a finisher, knockouts and time over.
- CPU brain with skill levels from easy to boss, seeded so matches replay identically.
- Roster of 36 caricatures in three categories (Politicians, Tycoons, Legends), each with a boss.
- Story ladder of ten rising-difficulty opponents ending with the boss, continues, and a score based on
  the damage taken across the run.
- Face pipeline: downloads Commons photos, rejects non-free licences, crops the head (macOS Vision helper
  for detection), feathers an oval mask and writes WebP faces plus credits with author, licence and tone.
- Faces and credits for all 36 fighters.
- 3D bobblehead fighters: suit, tie and limbs in roster colours, a big head wearing the photo face that
  keeps looking at the camera, procedural animation from move frame data and a springy head wobble.
- Three arenas (The Chamber, The Trading Floor, The Grand Gallery), a camera that frames every fighter,
  screen shake, finisher zoom and slow motion, and particle bursts for hits, blocks and knockdowns.
- HUD with portraits and health bars for every fighter, timer, power and guard bars and announcements.
- Keyboard (two players), gamepad and touch controls with Punch, Kick, Defend, Finisher and Swap buttons.
- Synthesised sound effects for swings, hits, blocks, finishers and knockouts.
- Title menu, pause menu and credits screen listing every face's author, source and licence.
- Brawl mode: 1v1 up to 4v4, any fighter or Random per slot, Player 2 on any slot, CPU difficulty and arena.
- Story mode: pick a league and a fighter, climb ten rising-difficulty opponents to the boss, three
  continues, "You saved the world!" ending with a damage-based score, rank and saved best per league.
- Menus work with mouse, touch, keyboard and gamepad; web manifest and icons for home-screen install.
- Faces fill the whole front of the head: tighter crops, a near-solid mask, 320 px textures.
- On-screen fight buttons on every device (mouse clicks work too) and one-tap 1v1 to 4v4 team size buttons.
