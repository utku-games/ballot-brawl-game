/**
 * Chooses the session's render look tier: `ultra` (sharper sun shadows, 8x MSAA, glossier floors, clearer air and a
 * richer grade) on the classic WebGL renderer on desktop, and `classic` (the look before the ultra tier) everywhere else.
 * Phones (a coarse pointer), WebGPURenderer sessions and WebGPU sessions that fell back to WebGL keep classic; `?look=classic` asks for it anywhere, and
 * `?look=ultra` forces ultra on any classic WebGL session, phones included, for testing on a device.
 * It is pure: the URL parameter, the pointer kind and the drawing backend in, a frozen decision out.
 */
import type { RendererBackend } from './rendererBackend';

/** The look tiers, from richest to cheapest. */
export type LookTier = 'ultra' | 'classic';

/** Why a tier was chosen, for the console, metrics.json and tests. */
export type LookReason = 'forced-by-param' | 'desktop-default' | 'coarse-pointer' | 'not-classic-renderer' | 'webgpu-fallback';

/** The URL parameter that picks a tier. */
export const LOOK_PARAM = 'look';

/** The only backend the ultra tier is tuned and measured on. */
const ULTRA_BACKEND: RendererBackend = 'webgl2';

/** Parameter values that pick each tier. */
const FORCE_VALUES: Readonly<Record<string, LookTier>> = Object.freeze({ ultra: 'ultra', classic: 'classic' });

/** What the choice needs to know, each value given explicitly. */
export interface LookInputs {
  /** The `?look=` value, or null when the URL has none. */
  param: string | null;
  /** Whether the primary pointer is coarse (a phone or tablet). */
  coarsePointer: boolean;
  /** The backend this session draws with (chooseBackend's result). */
  backend: RendererBackend;
  /** Whether WebGPURenderer was asked for and failed to start, so the classic renderer draws in its place. */
  fellBack: boolean;
}

/** The chosen tier and the reason. */
export interface LookChoice {
  tier: LookTier;
  reason: LookReason;
}

function choice(tier: LookTier, reason: LookReason): LookChoice {
  return Object.freeze({ tier, reason });
}

/**
 * Picks the tier. `?look=classic` always wins; ultra runs only on the classic WebGL renderer the player did not reach
 * through a failed WebGPU start, by default on desktop and on a phone only when forced. An unknown parameter value is ignored.
 */
export function chooseLookTier(inputs: Readonly<LookInputs>): LookChoice {
  const forced = inputs.param === null ? undefined : FORCE_VALUES[inputs.param.trim().toLowerCase()];
  if (forced === 'classic') return choice('classic', 'forced-by-param');
  if (inputs.backend !== ULTRA_BACKEND) return choice('classic', 'not-classic-renderer');
  if (inputs.fellBack) return choice('classic', 'webgpu-fallback');
  if (forced === 'ultra') return choice('ultra', 'forced-by-param');
  if (inputs.coarsePointer) return choice('classic', 'coarse-pointer');
  return choice('ultra', 'desktop-default');
}
