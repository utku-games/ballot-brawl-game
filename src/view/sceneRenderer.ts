/**
 * The renderer API the game draws through, shared by the engine's WebGL renderer and its WebGPURenderer port.
 * It is the engine's GameRenderer without the raw three.js renderer, which differs between the two (WebGLRenderer or
 * WebGPURenderer) and which no game code touches.
 * Scenes, cameras, environments, the post chain settings and the counters are the same on both, so views take this type.
 */
import type { GameRenderer } from '@utku/engine';

/** What a view or session needs from the renderer, whichever backend draws. */
export type SceneRenderer = Omit<GameRenderer, 'renderer'>;
