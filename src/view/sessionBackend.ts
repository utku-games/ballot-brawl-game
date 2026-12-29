/**
 * Browser adapter for the renderer: reads `?renderer=` and `navigator.gpu`, picks the session's backend once, creates the
 * matching renderer and publishes the choice on `window.ballotBackend` for the review captures.
 * Every player gets WebGPURenderer (gpu/gpuSession.ts), on WebGPU or on its own WebGL2 backend; the classic
 * WebGLRenderer (classicSession.ts) is loaded on demand only for `?renderer=webgl` or when WebGPURenderer cannot start.
 * The decision itself is the pure chooseBackend in core/rendererBackend.ts; this file does the page reads and window writes.
 */
import type { RenderCounters } from '@utku/engine';
import { chooseBackend, RENDERER_PARAM, WEBGPU_BUILT, type BackendChoice } from '../core/rendererBackend';
import { gpuRenderStats, startGpuSession } from './gpu/gpuSession';
import type { RenderStats } from './renderStats';
import { clearNodePorts } from './nodePorts';
import type { SceneRenderer } from './sceneRenderer';

/** A renderer and its stats reader. */
interface Started {
  view: SceneRenderer;
  stats: () => RenderStats;
}

/** The classic renderer, loaded on demand so the eager bundle never references it. */
async function classicRenderer(container: HTMLElement): Promise<Started> {
  const { startClassicSession } = await import('./classicSession');
  return startClassicSession(container);
}

/** What the review page reads: the choice, whether WebGPU itself draws, and the error that forced a fallback. */
export interface SessionBackend extends BackendChoice {
  /** True when WebGPURenderer draws through WebGPU, false on WebGL2 (its fallback backend or the classic renderer). */
  usesWebGPU: boolean;
  /** Why WebGPURenderer could not start, when the session fell back to the classic renderer; null otherwise. */
  failure: string | null;
}

/** The window fields the review page reads. */
interface BackendWindow extends Window {
  ballotBackend?: SessionBackend;
  /** The renderer's draw counters for the last frame, read by the review page on WebGPURenderer sessions. */
  ballotCounters?: () => RenderCounters;
  /** Distinct materials and compiled programs and pipelines, read by the review page around each fps run. */
  ballotRenderStats?: () => RenderStats;
}

/** Picks this session's backend from the page; the pure rules are chooseBackend's. */
export function pickSessionBackend(): BackendChoice {
  return chooseBackend({
    param: new URLSearchParams(window.location.search).get(RENDERER_PARAM),
    hasWebGpu: 'gpu' in navigator,
    webGpuBuilt: WEBGPU_BUILT,
  });
}

function publish(backend: SessionBackend, started: Started): SceneRenderer {
  const target = window as BackendWindow;
  target.ballotBackend = Object.freeze(backend);
  target.ballotCounters = () => started.view.counters();
  target.ballotRenderStats = started.stats;
  return started.view;
}

/**
 * Creates the session's renderer on the chosen backend and publishes it; call before any material is built, since the
 * WebGPURenderer session installs the node ports the material builders read. A WebGPURenderer that cannot start falls
 * back to the classic renderer and records why.
 */
export async function createSessionRenderer(container: HTMLElement): Promise<SceneRenderer> {
  const choice = pickSessionBackend();
  if (choice.backend === 'webgl2') return publish({ ...choice, usesWebGPU: false, failure: null }, await classicRenderer(container));
  const canvasesBefore = new Set(container.querySelectorAll('canvas'));
  try {
    const view = await startGpuSession(container, choice.backend === 'webgl2-node');
    return publish({ ...choice, usesWebGPU: view.usesWebGPU, failure: null }, { view, stats: () => gpuRenderStats(view) });
  } catch (error) {
    clearNodePorts();
    for (const canvas of container.querySelectorAll('canvas')) if (!canvasesBefore.has(canvas)) canvas.remove();
    const failure = error instanceof Error ? error.message : String(error);
    console.warn('WebGPURenderer failed to start, drawing with the classic WebGL renderer:', failure);
    return publish({ backend: 'webgl2', reason: choice.reason, usesWebGPU: false, failure }, await classicRenderer(container));
  }
}
