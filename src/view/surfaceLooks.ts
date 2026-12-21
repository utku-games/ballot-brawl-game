/**
 * How fighter and crowd surfaces are shaded in the drawn arcade look: flat toon bands instead of the old glossy vinyl.
 * Costume parts get three hard bands with a fairly dark shadow side so shapes read like drawn cel shading, and skin
 * (hands, necks, crowd heads) gets softer, lighter bands so it never turns muddy next to the photo head cards.
 * Pure mapping with no Three.js imports, so the costume code, the crowd and the tests share one rule.
 */
import { ColorSlot, type Paint } from './partSpec';

/** Banded lighting of one surface: how many flat light bands and how much light the darkest band keeps. */
export interface ToonBands {
  steps: number;
  shadowLevel: number;
}

/** Costume, hair, shoes and props: three crisp bands. */
export const COSTUME_BANDS: Readonly<ToonBands> = { steps: 3, shadowLevel: 0.5 };
/** Hands, necks and crowd heads: lighter shade so skin stays clean. */
export const SKIN_BANDS: Readonly<ToonBands> = { steps: 3, shadowLevel: 0.68 };

/** The bands for a part painted with this slot or fixed colour. */
export function bandsForPaint(paint: Paint): Readonly<ToonBands> {
  return paint === ColorSlot.Skin ? SKIN_BANDS : COSTUME_BANDS;
}
