/**
 * Keeps photo head cards from stacking on screen: when two heads stand closer than a card's width across the screen,
 * each is nudged sideways away from its neighbour, never by more than a small cap, so a clinch still reads as two faces.
 * Positions are along the camera's right axis in meters; the result is one sideways offset per head in the same order.
 * Pure arithmetic with no Three.js imports, run by the match view after the fighters have moved each frame.
 */

/** Across-screen gap two head centres keep, meters: about a head card's width. */
export const CARD_GAP = 0.95;
/** Largest sideways nudge of one card, meters, so the card never leaves its neck. */
export const MAX_NUDGE = 0.4;
/** Relaxation passes: enough for a 4v4 crowd to settle. */
const PASSES = 4;
const HALF = 2;

/** Sideways offsets, one per head, that open stacked heads up to CARD_GAP apart (each capped at MAX_NUDGE). */
export function spreadCards(across: readonly number[]): number[] {
  const order = across.map((x, i) => ({ x, i })).sort((a, b) => a.x - b.x || a.i - b.i);
  const offset = new Array<number>(across.length).fill(0);
  for (let pass = 0; pass < PASSES; pass += 1) {
    for (let k = 1; k < order.length; k += 1) {
      const left = order[k - 1];
      const right = order[k];
      const gap = right.x + offset[right.i] - (left.x + offset[left.i]);
      if (gap >= CARD_GAP) continue;
      const push = (CARD_GAP - gap) / HALF;
      offset[left.i] = Math.max(-MAX_NUDGE, offset[left.i] - push);
      offset[right.i] = Math.min(MAX_NUDGE, offset[right.i] + push);
    }
  }
  return offset;
}
