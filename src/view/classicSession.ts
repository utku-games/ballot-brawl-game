/**
 * Starts a classic WebGLRenderer session: the engine's createGameRenderer with this game's GLSL patches, as before the
 * WebGPU switch.
 * Sessions load it on demand, only for `?renderer=webgl` or when WebGPURenderer cannot start, so the eager bundle does
 * not reference the classic renderer.
 * The material builders take their GLSL path because no node ports are installed on this path.
 */
import { createGameRenderer } from '@utku/engine';
import { clearNodePorts } from './nodePorts';
import type { SceneRenderer } from './sceneRenderer';

/** Clears any node ports and creates the classic renderer in `container`. */
export function startClassicSession(container: HTMLElement): SceneRenderer {
  clearNodePorts();
  return createGameRenderer(container);
}
