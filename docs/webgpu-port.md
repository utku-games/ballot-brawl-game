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

- WebGPU is the default where the browser has `navigator.gpu` (`WEBGPU_BUILT` is `true` in
  `src/core/rendererBackend.ts`); `?renderer=webgl` forces WebGL2, `?renderer=webgpu` forces WebGPU where it runs.
- `src/view/sessionBackend.ts` creates the session's renderer:
  - WebGPU sessions load `src/view/gpu/gpuSession.ts` on demand, install the node ports and draw with the engine's
    `createGpuGameRenderer` (`@utku/engine/webgpu`, utku-engine v0.22.0). Where the browser gives no adapter,
    WebGPURenderer draws the same node materials through its own WebGL2 backend.
  - WebGL sessions (no WebGPU, or `?renderer=webgl`) keep the engine's `createGameRenderer` and the GLSL patches, as in
    0.41.0. If the WebGPU chunk or renderer fails to start, the session falls back to this path and records why.
  - `window.ballotBackend` records the choice, its reason, `usesWebGPU` and any failure; review shots copy it into
    `metrics.json`.
- `src/view/nodePorts.ts` is the switch the material builders read: the toon materials, ink hulls, costume paint, prop
  finish, head cards and hit effects take the node path only when the WebGPU session has installed its ports.
- three's WebGPU build, its node addons and the engine's WebGPU entry ship in their own chunk (`vendor-webgpu`, see
  `vite.config.ts`), so the eager download is the same as before and WebGL sessions never fetch the WebGPU code.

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

## Needs the GPU

Steps 2, 4 and 5 need captures on a free GPU: a side-by-side of each review shot on both backends, and the fps runs.
