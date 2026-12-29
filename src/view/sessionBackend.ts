/**
 * Browser adapter for the graphics backend: reads `?renderer=` and `navigator.gpu`, picks the session's backend once,
 * creates the matching renderer and publishes the choice on `window.ballotBackend` for the review captures.
 * WebGPU sessions load the gpu/gpuSession chunk (three/webgpu, the TSL ports) on demand and draw with WebGPURenderer,
 * which uses its WebGL2 backend where no adapter is given; WebGL sessions keep the engine's WebGLRenderer and GLSL patches.
 * The decision itself is the pure chooseBackend in core/rendererBackend.ts; this file does the page reads and window writes.
 */
import { createGameRenderer, type RenderCounters } from '@utku/engine';
import { chooseBackend, RENDERER_PARAM, WEBGPU_BUILT, type BackendChoice } from '../core/rendererBackend';
import { clearNodePorts } from './nodePorts';
import type { SceneRenderer } from './sceneRenderer';

/** What the review page reads: the choice, whether WebGPU itself draws, and the error that forced a fallback. */
export interface SessionBackend extends BackendChoice {
  /** True when WebGPURenderer draws through WebGPU, false on WebGL2 (either renderer). */
  usesWebGPU: boolean;
  /** Why the WebGPU session could not start, when it fell back to the WebGL renderer; null otherwise. */
  failure: string | null;
}

/** The window fields the review page reads. */
interface BackendWindow extends Window {
  ballotBackend?: SessionBackend;
  /** The renderer's draw counters for the last frame, read by the review page on WebGPURenderer sessions. */
  ballotCounters?: () => RenderCounters;
}

/** Picks this session's backend from the page; the pure rules are chooseBackend's. */
export function pickSessionBackend(): BackendChoice {
  return chooseBackend({
    param: new URLSearchParams(window.location.search).get(RENDERER_PARAM),
    hasWebGpu: 'gpu' in navigator,
    webGpuBuilt: WEBGPU_BUILT,
  });
}

function publish(backend: SessionBackend, view: SceneRenderer): SceneRenderer {
  const target = window as BackendWindow;
  target.ballotBackend = Object.freeze(backend);
  target.ballotCounters = () => view.counters();
  return view;
}

/**
 * Creates the session's renderer on the chosen backend and publishes it; call before any material is built, since the
 * WebGPU session installs the node ports the material builders read. A WebGPU session that cannot start (its chunk fails
 * to load, or the renderer fails to initialise) falls back to the WebGL renderer and records why.
 */
export async function createSessionRenderer(container: HTMLElement): Promise<SceneRenderer> {
  const choice = pickSessionBackend();
  if (choice.backend === 'webgl2') return publish({ ...choice, usesWebGPU: false, failure: null }, createGameRenderer(container));
  const canvasesBefore = new Set(container.querySelectorAll('canvas'));
  try {
    const { startGpuSession } = await import('./gpu/gpuSession');
    const view = await startGpuSession(container, false);
    return publish({ ...choice, usesWebGPU: view.usesWebGPU, failure: null }, view);
  } catch (error) {
    clearNodePorts();
    for (const canvas of container.querySelectorAll('canvas')) if (!canvasesBefore.has(canvas)) canvas.remove();
    const failure = error instanceof Error ? error.message : String(error);
    console.warn('WebGPU session failed, drawing with WebGL:', failure);
    return publish({ backend: 'webgl2', reason: choice.reason, usesWebGPU: false, failure }, createGameRenderer(container));
  }
}
