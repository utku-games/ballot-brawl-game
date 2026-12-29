/**
 * Chooses the graphics backend for a session: WebGPU when the browser offers it and the game is built for it, WebGL2
 * otherwise, with `?renderer=webgpu|webgl` to force one for captures and comparisons.
 * The build ships with WebGPU support on (WEBGPU_BUILT), since the engine's renderer and post chain and this game's
 * shader patches all run as node materials (docs/webgpu-port.md); turning it off sends every session to WebGL2.
 * It is pure: the URL parameter, the browser's WebGPU flag and the build's support flag in, a frozen decision out.
 */

/** The two backends three.js can draw with. */
export type RendererBackend = 'webgpu' | 'webgl2';

/** Why a backend was chosen, for the console, metrics.json and tests. */
export type BackendReason = 'forced-by-param' | 'webgpu-available' | 'webgpu-unavailable' | 'webgpu-not-built';

/** The URL parameter that forces a backend. */
export const RENDERER_PARAM = 'renderer';

/**
 * Whether this build's materials and post chain run under WebGPU. On since the port in docs/webgpu-port.md landed, which
 * makes WebGPU the default where the browser supports it; false would send every session to WebGL2.
 */
export const WEBGPU_BUILT = true;

/** Parameter values that force each backend. */
const FORCE_VALUES: Readonly<Record<string, RendererBackend>> = Object.freeze({
  webgpu: 'webgpu',
  webgl: 'webgl2',
  webgl2: 'webgl2',
});

/** What the selection needs to know, each value given explicitly. */
export interface BackendInputs {
  /** The `?renderer=` value, or null when the URL has none. */
  param: string | null;
  /** Whether `navigator.gpu` exists in this browser. */
  hasWebGpu: boolean;
  /** Whether the build supports WebGPU (WEBGPU_BUILT in the shipped game). */
  webGpuBuilt: boolean;
}

/** The chosen backend and the reason. */
export interface BackendChoice {
  backend: RendererBackend;
  reason: BackendReason;
}

/**
 * Picks the backend. A forcing parameter wins only for a backend that can run: WebGPU is forced only when the browser
 * has it and the build supports it, so a forced WebGPU never yields a blank canvas.
 */
export function chooseBackend(inputs: Readonly<BackendInputs>): BackendChoice {
  const forced = inputs.param === null ? undefined : FORCE_VALUES[inputs.param.trim().toLowerCase()];
  const webGpuRuns = inputs.hasWebGpu && inputs.webGpuBuilt;
  if (forced === 'webgl2') return Object.freeze({ backend: 'webgl2', reason: 'forced-by-param' });
  if (forced === 'webgpu' && webGpuRuns) return Object.freeze({ backend: 'webgpu', reason: 'forced-by-param' });
  if (!inputs.webGpuBuilt) return Object.freeze({ backend: 'webgl2', reason: 'webgpu-not-built' });
  if (!inputs.hasWebGpu) return Object.freeze({ backend: 'webgl2', reason: 'webgpu-unavailable' });
  return Object.freeze({ backend: 'webgpu', reason: 'webgpu-available' });
}
