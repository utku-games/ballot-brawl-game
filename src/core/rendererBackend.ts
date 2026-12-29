/**
 * Chooses the renderer for a session: the classic WebGLRenderer by default, and three.js WebGPURenderer on request
 * (`?renderer=webgpu`, or `?renderer=fallback` for its WebGL2 backend), drawing the TSL ports of the game's patches.
 * WebGPU becomes the default only when WEBGPU_DEFAULT is on, after it holds 60 fps on every review shot and matches the
 * classic renderer (docs/webgpu-port.md); browsers without WebGPU always get the classic renderer unless forced.
 * It is pure: the URL parameter, the browser's WebGPU flag and the build switches in, a frozen decision out.
 */

/**
 * What draws: `webgpu` is WebGPURenderer on WebGPU, `webgl2-node` is WebGPURenderer on its WebGL2 backend (the same
 * node materials), and `webgl2` is the classic WebGLRenderer with the GLSL patches.
 */
export type RendererBackend = 'webgpu' | 'webgl2-node' | 'webgl2';

/** Why a backend was chosen, for the console, metrics.json and tests. */
export type BackendReason = 'forced-by-param' | 'classic-default' | 'webgpu-available' | 'webgpu-unavailable' | 'webgpu-not-built';

/** The URL parameter that forces a backend. */
export const RENDERER_PARAM = 'renderer';

/**
 * Whether this build's materials and post chain run under WebGPURenderer, so `?renderer=webgpu` can use it. On since
 * the port in docs/webgpu-port.md landed; false would send every session to the classic WebGLRenderer.
 */
export const WEBGPU_BUILT = true;

/**
 * Whether WebGPURenderer is the default. Off: on the 2026-12-30 GPU captures it held 60 fps on every shot but fell
 * behind the classic renderer on two (rooftop-team 106.7 and polling-station 98.7 fps against 120).
 */
export const WEBGPU_DEFAULT = false;

/** Parameter values that force each backend. */
const FORCE_VALUES: Readonly<Record<string, RendererBackend>> = Object.freeze({
  webgpu: 'webgpu',
  fallback: 'webgl2-node',
  webgl: 'webgl2',
  webgl2: 'webgl2',
});

/** What the selection needs to know, each value given explicitly. */
export interface BackendInputs {
  /** The `?renderer=` value, or null when the URL has none. */
  param: string | null;
  /** Whether `navigator.gpu` exists in this browser. */
  hasWebGpu: boolean;
  /** Whether the build supports WebGPURenderer (WEBGPU_BUILT in the shipped game). */
  webGpuBuilt: boolean;
  /** Whether WebGPURenderer is the default (WEBGPU_DEFAULT in the shipped game). */
  webGpuDefault: boolean;
}

/** The chosen backend and the reason. */
export interface BackendChoice {
  backend: RendererBackend;
  reason: BackendReason;
}

function choice(backend: RendererBackend, reason: BackendReason): BackendChoice {
  return Object.freeze({ backend, reason });
}

/**
 * Picks the backend. A forcing parameter wins only for a backend that can run: WebGPU only where the browser has it
 * (else the classic renderer draws), and WebGPURenderer only when the build supports it. Only `?renderer=fallback`
 * picks WebGPURenderer's WebGL2 backend.
 */
export function chooseBackend(inputs: Readonly<BackendInputs>): BackendChoice {
  const forced = inputs.param === null ? undefined : FORCE_VALUES[inputs.param.trim().toLowerCase()];
  if (forced === 'webgl2') return choice('webgl2', 'forced-by-param');
  if (!inputs.webGpuBuilt) return choice('webgl2', 'webgpu-not-built');
  if (forced === 'webgl2-node') return choice('webgl2-node', 'forced-by-param');
  if (forced === undefined && !inputs.webGpuDefault) return choice('webgl2', 'classic-default');
  if (!inputs.hasWebGpu) return choice('webgl2', 'webgpu-unavailable');
  return choice('webgpu', forced === 'webgpu' ? 'forced-by-param' : 'webgpu-available');
}
