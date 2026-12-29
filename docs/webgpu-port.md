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

- `src/core/rendererBackend.ts` holds the backend choice:
  - WebGPU where `navigator.gpu` exists and the build supports it, WebGL2 otherwise;
  - `?renderer=webgpu|webgl` forces one, but never a backend that cannot run.
- `src/view/sessionBackend.ts` reads the page once and publishes the choice on `window.ballotBackend`.
- `WEBGPU_BUILT` is `false`, so every session still draws with WebGL2 and reports the reason `webgpu-not-built`.
- Each review shot's entry in `metrics.json` records the backend.
- The triangle and draw-call caps are lifted in `docs/art-direction.md`; the frame-rate floors and download size hold.

## Inventory

### Engine (utku-engine, owns the renderer, so it goes first)

This game pins `@utku/engine` at v0.19.0. The port lands in a later engine release, so the pin moves to that release.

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

| File | What it patches | TSL replacement |
| --- | --- | --- |
| `src/view/inkHull.ts` | Fighter ink hull: vertex push along the normal, scaled by view depth | `MeshBasicNodeMaterial` with a `positionNode` offset by `normalView` times depth |
| `src/view/inkHull.ts` | Crowd ink hull: the same push with each instance's matrix | Same node, with the instance matrix applied to the normal |
| `src/view/costumePaint.ts` | Cloth tile projected from three sides in rest space, on cloth vertices only | A `colorNode` with a triplanar texture lookup, masked by the cloth attribute |
| `src/view/propFinish.ts` | World-space floor grime, rubbed tops and gloss streaks on standard materials | `colorNode` and `roughnessNode` from `positionWorld` |
| `src/view/stickerBorder.ts` | Paper border round a head card's photo, from a ring of alpha samples | A `colorNode` and `opacityNode` from the same ring of texture samples |
| `scripts/review/drawTally.ts` | Counts draws by wrapping the WebGL context | Read `renderer.info.render` after each frame, which both backends fill |

Canvas 2D textures (share card, market textures, surface atlas) need no change.

## Order

1. The engine: renderer creation, post chain, the material helpers and `chainShaderPatch`, released as one version.
2. Bump this game's engine pin to that release, with no look change on WebGL2 (captures compared on the GPU).
3. Port the five patches in the table above, each keeping its look; then the draw tally.
4. Turn `WEBGPU_BUILT` on; capture every review shot with `?renderer=webgpu` and `?renderer=webgl` and compare.
5. With the caps lifted, spend the headroom on look work, judged by blind review and the frame-rate floors.

## Needs the GPU

Steps 2, 4 and 5 need captures on a free GPU: a side-by-side of each review shot on both backends, and the fps runs.
