/**
 * Keeps costume colours inside the range where every toon band reads: near-black is lifted to a dark charcoal so bands
 * and the ink outline show on black suits, and near-white is held under a paper ceiling so a white kit's lit band does
 * not clip to flat white. Colours are linear RGB in 0..1; the lift is the same on every channel and the hold scales all
 * three, so both keep the hue, and colours in between pass through unchanged.
 * Pure arithmetic with no Three.js imports, shared by the fighter merge and its tests.
 */

/** Linear luminance a costume colour never falls below: about sRGB #636363, so lapels and toon bands read on a black suit. */
export const INK_FLOOR = 0.125;

/** Linear luminance a costume colour never rises above: about sRGB #d0d0d0, so a white kit keeps a lit and a shade band. */
export const PAPER_CEILING = 0.62;

/** Rec. 709 luminance weights for linear RGB. */
const LUMA_R = 0.2126;
const LUMA_G = 0.7152;
const LUMA_B = 0.0722;

/** A linear RGB colour. */
export type Rgb = readonly [number, number, number];

export function luminance(c: Rgb): number {
  return c[0] * LUMA_R + c[1] * LUMA_G + c[2] * LUMA_B;
}

/** The colour lifted to the ink floor, or unchanged when it is already brighter. */
export function liftDark(c: Rgb, floor: number = INK_FLOOR): Rgb {
  const lift = floor - luminance(c);
  if (lift <= 0) return c;
  return [Math.min(1, c[0] + lift), Math.min(1, c[1] + lift), Math.min(1, c[2] + lift)];
}

/** The colour scaled down to the paper ceiling, or unchanged when it is already darker. */
export function holdBright(c: Rgb, ceiling: number = PAPER_CEILING): Rgb {
  const l = luminance(c);
  if (l <= ceiling) return c;
  const k = ceiling / l;
  return [c[0] * k, c[1] * k, c[2] * k];
}
