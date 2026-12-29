/**
 * Starts a classic WebGLRenderer session: the engine's createGameRenderer with this game's GLSL patches, as before the
 * WebGPU switch.
 * It is the default session and the one a WebGPURenderer session falls back to when it cannot start; it imports nothing
 * from three's WebGPU build, so classic sessions download about 7 kB more than before the port.
 * The material builders take their GLSL path because no node ports are installed on this path.
 */
import { createGameRenderer, type GameRenderer } from '@utku/engine';
import { uniqueMaterials, type RenderStats } from './renderStats';
import { clearNodePorts } from './nodePorts';
import type { SceneRenderer } from './sceneRenderer';

/** Distinct materials in the scene and the programs WebGLRenderer has compiled (a program is its pipeline here). */
function classicStats(view: GameRenderer): RenderStats {
  const programs = view.renderer.info.programs?.length ?? 0;
  return { materials: uniqueMaterials(view.scene), programs, pipelines: programs };
}

/** Clears any node ports and creates the classic renderer in `container`, with its stats reader. */
export function startClassicSession(container: HTMLElement): { view: SceneRenderer; stats: () => RenderStats } {
  clearNodePorts();
  const view = createGameRenderer(container);
  return { view, stats: () => classicStats(view) };
}
