# WebGPU port

This plan moves Ballot Brawl from three.js `WebGLRenderer` to `WebGPURenderer`. It lists every piece of shader code the
port has to rewrite, in utku-engine and in this game, and the order to land them in. The owner asked for it on
2026-12-29 as headline 1 of the graphics plan, together with lifting the triangle and draw-call caps.

## Why it is not a renderer swap

`WebGPURenderer` draws only node materials. It never calls `onBeforeCompile`, it rejects `ShaderMaterial`, and it
replaces `EffectComposer` passes with its own TSL post-processing. Ballot Brawl's look comes from GLSL patches on
built-in materials (the ink hulls, costume paint, prop finish, sticker borders) and from the engine's outline, bloom and
colour-grade passes, so each of them has to be rewritten in TSL.

The payoff is one renderer for both paths. `WebGPURenderer` uses its WebGPU backend where the browser has it and falls
back to its own WebGL2 backend elsewhere, drawing the same node materials. Once the port lands, the old
`WebGLRenderer` path can go.

## What ships now

- The classic WebGLRenderer with the GLSL patches (`src/view/classicSession.ts`) stays the default for every player,
  because WebGPURenderer was slower on two review shots (see Decision below).
- `?renderer=webgpu` draws with three.js WebGPURenderer through the engine's `createGpuGameRenderer`
  (`@utku/engine/webgpu`, utku-engine v0.22.1) on WebGPU where the browser has it; `?renderer=fallback` uses
  WebGPURenderer's own WebGL2 backend with the same node materials. `?renderer=webgl` forces the classic renderer, and
  `?renderer=webgpu` in a browser without WebGPU also draws with the classic renderer.
- `WEBGPU_DEFAULT` in `src/core/rendererBackend.ts` turns WebGPU on as the default once it passes the bar; browsers
  without WebGPU keep the classic renderer.
- `src/view/sessionBackend.ts` creates the renderer and publishes `window.ballotBackend` (backend `webgpu`,
  `webgl2-node` or `webgl2`, the reason, `usesWebGPU` and any start failure) and `window.ballotRenderStats` (distinct
  materials, compiled programs and pipelines); review shots copy both into `metrics.json`.
- `src/view/nodePorts.ts` is the switch the material builders read: the toon materials, ink hulls, costume paint, prop
  finish, head cards and hit effects take the node path when the WebGPURenderer session has installed its ports.

### Download size

`src/view/gpu/gpuSession.ts` is imported on demand, so three's WebGPU build, the engine's WebGPU entry and the TSL
ports ship in their own chunks (`vendor-webgpu` 235.1 kB gzip, `gpuSession` 1.9 kB) that classic sessions never fetch.

| Session | Eager JS, gzip | Before the port |
| --- | --- | --- |
| Classic (default) | 442.0 kB (index 165.7, vendor 271.9, shared 4.4) | 434.5 kB (index 168.6, vendor 265.9) |
| `?renderer=webgpu` or `fallback` | 679.0 kB (classic plus 237.0 kB on demand) | - |

The vendor chunk grows by 6 kB with utku-engine v0.19.0 to v0.22.1 itself. If WebGPU ever becomes the only renderer,
note that utku-engine bundles its main entry as one module, so the classic renderer's weight (about 118 kB gzip) stays
in the vendor chunk until the engine gives its WebGL renderer an entry of its own.

## Decision (GPU captures, 2026-12-30)

The rule: WebGPU becomes the default only if it holds 60 fps or more on every shot and is at least as fast as the
classic renderer. All three renderers ran every review shot under the shared GPU lock, headless Chromium, muted, on the
studio Mac (120 Hz display, so 120 is the cap). Fps over 30 frames, p95 frame time in ms:

| Shot | Classic WebGL | WebGPU | WebGPURenderer WebGL2 |
| --- | --- | --- | --- |
| chamber-intro | 120 (10.1) | 120 (10.0) | 120 (9.9) |
| trading-exchange | 120 (9.9) | 120 (10.2) | 116.4 (10.0) |
| rooftop-team | 120 (10.0) | **106.7** (10.3) | 116.8 (9.8) |
| polling-station | 120 (9.9) | **98.7** (10.0) | 99.0 (10.0) |
| kick-hit | 120 (9.7) | 120 (10.1) | 120 (9.7) |
| lineup-legends | 120 (9.5) | 120 (9.3) | 119.9 (9.6) |
| lineup-politicians | 120 (9.6) | 120 (9.6) | 120 (9.2) |
| intro-closeup | 120 (9.7) | 120 (9.8) | 107.0 (9.6) |
| super-camera | 120 (10.0) | 120 (9.8) | 111.9 (9.9) |
| victory | 120 (9.8) | 120.1 (10.0) | 120.1 (9.9) |

WebGPU holds 60 everywhere but falls behind the classic renderer on rooftop-team and polling-station, the two busiest
arenas, and the WebGL2 fallback falls behind on five shots, so the classic renderer stays the default.

Pipelines are shared: on WebGPU the scene draws with 54 to 93 distinct materials through 50 to 58 render pipelines
(82 to 105 vertex plus fragment programs), against 35 to 48 programs on the classic renderer. During a measured run
WebGPU compiled at most 6 more pipelines (new effects coming on screen, not rebuilds), and none on the lineups.

Looks: on the static lineups the mean difference per channel is 2.5 (WebGPU) and 1.4 (fallback against WebGPU) out of
255; the ink hulls, sticker borders, costume paint and prop finish match. The fight shots differ by 5 to 28 because each
renderer catches the scripted fight at a slightly different moment, not because of the look.

## Inventory

### Engine (utku-engine, owns the renderer, so it goes first)

This game pins `@utku/engine` at v0.22.0, the release that ported all of the pieces below (`createGpuGameRenderer` and
the TSL post chain, `addGpuRimLight`, `gpuParticleView`); `chainShaderPatch` stays WebGL-only, so the game's three
patches that use it have their own TSL ports.

- `createGameRenderer`: the `WebGLRenderer`, its render targets and the MSAA fallback.
- The post chain this game turns on in `src/view/renderLook.ts`: soft sun shadows, ink outlines (`setOutlines`),
  colour grade (`setColorGrade`) and bloom (`setBloom`).
- Material helpers this game calls:
  - `createSurfaceMaterial` (arena kit, trading floor set, market statues)
  - `createToonGradient` (toon materials)
  - `addRimLight` (head cards)
  - `chainShaderPatch`, the GLSL patch chain used by three game files below
  - `ParticlePool` (hit effects)

### This game

| File | What it patches | TSL port | Test |
| --- | --- | --- | --- |
| `src/view/inkHull.ts` | Fighter ink hull: vertex push along the normal, scaled by view depth | `gpu/tslInkHull.ts`: a back-face `MeshBasicNodeMaterial` whose `vertexNode` pushes the view position along the view normal by width times depth; skinning runs first | `gpu/tslInkHull.test.ts` |
| `src/view/inkHull.ts` | Crowd ink hull: the same push with each instance's matrix | The same node: three applies the instance matrix to the local position and normal before it | `gpu/tslInkHull.test.ts` |
| `src/view/costumePaint.ts` | Cloth tile projected from three sides in rest space, on cloth vertices only | `gpu/tslCostumePaint.ts`: a `colorNode` with the triplanar tile reads on the raw position and normal, masked by the cloth attribute | `gpu/tslCostumePaint.test.ts` |
| `src/view/propFinish.ts` | World-space floor grime, rubbed tops, gloss streaks and drawn edges on standard materials | `gpu/tslPropFinish.ts`: `colorNode` and `roughnessNode` from `positionWorld`, the same hash noise, edges from the propEdges attributes; `finishProps` swaps each finished material for its shared node twin | `gpu/tslPropFinish.test.ts` |
| `src/view/stickerBorder.ts` | Paper border round a head card's photo, from a ring of alpha samples | `gpu/tslStickerBorder.ts`: a `colorNode` that picks paper or photo with `select` over the same ring of samples; the alpha test stays the material's | `gpu/tslStickerBorder.test.ts` |
| `scripts/review/drawTally.ts` | Counts draws by wrapping the WebGL context | On WebGPURenderer sessions the review page adds up `renderer.info.render` per frame (`addFrame`) | `drawTally.test.ts` |

The engine helpers the game calls have WebGPU twins wired in the same places: `addGpuRimLight` for the fighter and
face rims, toon node materials on the shared `createToonGradient` maps, and `gpuParticleView` for the hit effects'
particle pools (added through `ParticlePool.object`). `createSurfaceMaterial` and the other unpatched built-in
materials are converted by WebGPURenderer itself.

Canvas 2D textures (share card, market textures, surface atlas) need no change.

## Order

1. Done in utku-engine v0.22.0: renderer creation, post chain, the material helpers and their node twins.
2. Done: the engine pin moved from v0.19.0 to v0.22.0 (0.20.0 and 0.21.x only add height-fog options this game does
   not use; 0.22.0 adds the WebGPU entry, `ParticlePool.object` and retypes `StreakPool.mesh` and `SlashTrail.mesh`,
   which this game does not use).
3. Done: the five patches above, each with a test of how it attaches to its material; then the draw tally.
4. Done: `WEBGPU_BUILT` on; every review shot captured with `?renderer=webgpu` and `?renderer=webgl` (see GPU check).
5. Next: with the caps lifted, spend the headroom on look work, judged by blind review and the frame-rate floors.
