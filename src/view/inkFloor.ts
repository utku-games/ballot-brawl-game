/**
 * Lifts near-black costume colours to a dark charcoal so the toon bands and the ink outline still read on black suits.
 * Colours are linear RGB in 0..1; anything darker than the floor's luminance gets the same neutral lift on every channel,
 * which keeps its hue, and brighter colours pass through unchanged.
 * Pure arithmetic with no Three.js imports, shared by the fighter merge and its tests.
 */

/** Linear luminance a costume colour never falls below: about sRGB #545454, so lapels and toon bands read on a black suit. */
export const INK_FLOOR = 0.09;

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
