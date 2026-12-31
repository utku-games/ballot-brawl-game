/**
 * Builds the brightness ramp of the ultra tier's toon gradient: the same bands, at the same places, as the engine's
 * nearest-filtered ramp, but sampled on a fine strip whose band edges blend over a narrow smoothstep.
 * A hard one-texel-per-band ramp flips between bands from one pixel to the next, which reads as stair-stepped,
 * aliased band edges on curved bodies; a soft edge a few percent of the light range wide keeps the cel look and drops the jaggies.
 * Pure logic with no DOM or Three.js imports: levels in, byte levels out; toonMaterials.ts turns them into a texture.
 */
import { ToonRampError } from '../core/errors';

/** Texels across the fine ramp: enough that a linear filter between neighbours never shows a step. */
export const SMOOTH_RAMP_TEXELS = 256;
/** Width of each band edge as a share of the ramp (the dot-product range of the light): narrow, so bands stay crisp. */
export const BAND_EDGE_WIDTH = 0.03;

/** Hermite smoothstep of t clamped to 0..1. */
function smooth(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
}

/**
 * The fine ramp for `levels` (the engine's band levels, 0..255, darkest first) over `texels` texels: band i covers the
 * same share of the ramp as its single texel did, and each edge between bands blends across `edge` of the ramp.
 */
export function smoothRamp(levels: readonly number[], texels: number, edge: number): number[] {
  if (levels.length < 2) throw new ToonRampError(`a ramp needs at least two levels, got ${levels.length}`);
  if (!Number.isInteger(texels) || texels < levels.length) throw new ToonRampError(`ramp texels must be an integer of at least ${levels.length}, got ${texels}`);
  if (!(edge > 0) || edge >= 1 / levels.length) throw new ToonRampError(`band edge must be within (0, ${1 / levels.length}), got ${edge}`);
  const bands = levels.length;
  return Array.from({ length: texels }, (_, i) => {
    const u = (i + 0.5) / texels;
    let level = levels[0];
    for (let b = 1; b < bands; b += 1) {
      const boundary = b / bands;
      level += (levels[b] - levels[b - 1]) * smooth((u - boundary) / edge + 0.5);
    }
    return Math.round(level);
  });
}
