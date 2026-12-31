/**
 * How dark the contact shade gets in each arena, as a scale on the fighter disc's and the store props' darkness.
 * The shade darkens the floor under it by a share, so on the dark trading floor, the studio floor and the dusk-lit
 * rooftop full strength drives the floor to black and the pool reads as a hole; there it is capped near 55 to 60%.
 * Pure data and lookup with no DOM or Three.js imports; matchView.ts and the arena sets apply it.
 */
import { ArenaKind } from './arenaKinds';

/** Full strength, for the bright wood, tile and marble floors. */
const FULL = 1;
/** For floors that render near-black under their light: about 55 to 60% darkening at the core instead of 90%. */
const DARK_FLOOR = 0.62;

/** The contact shade scale per arena. */
export const CONTACT_SHADE_SCALE: Readonly<Record<ArenaKind, number>> = Object.freeze({
  [ArenaKind.Parliament]: FULL,
  [ArenaKind.Museum]: FULL,
  [ArenaKind.PollingStation]: FULL,
  [ArenaKind.TradingFloor]: DARK_FLOOR,
  [ArenaKind.Studio]: DARK_FLOOR,
  [ArenaKind.Rooftop]: DARK_FLOOR,
});

/** The contact shade scale for `arena`. */
export function contactShadeScale(arena: ArenaKind): number {
  return CONTACT_SHADE_SCALE[arena];
}
