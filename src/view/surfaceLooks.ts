/**
 * How fighter and crowd surfaces are shaded in the drawn arcade look: flat toon bands, no specular, no vinyl gloss.
 * Every fighter surface, costume and skin alike, shares one three-band ramp, so a fighter is one merged mesh and reads
 * as one drawn figure; the crowd keeps its own darker costume and lighter skin bands so it stays behind the fight.
 * Pure data with no Three.js imports, so the costume code, the crowd and the tests share one rule.
 */

/** Banded lighting of one surface: how many flat light bands and how much light the darkest band keeps. */
export interface ToonBands {
  steps: number;
  shadowLevel: number;
}

/** The one ramp of every fighter surface: three hard bands with a clear step between them, the shadow still light enough that skin never turns muddy. */
export const FIGHTER_BANDS: Readonly<ToonBands> = { steps: 3, shadowLevel: 0.52 };
/** Crowd bodies: three crisp bands with a fairly dark shadow side. */
export const COSTUME_BANDS: Readonly<ToonBands> = { steps: 3, shadowLevel: 0.5 };
/** The spectator kit crowd: softer bands than the fighters, so the people behind read as a calm painted backdrop, not toys. */
export const CROWD_KIT_BANDS: Readonly<ToonBands> = { steps: 6, shadowLevel: 0.6 };
/** Spectator kit faces: a lighter, softer shadow side than the crowd's bodies, so a face under the stand lights stays an open, readable
 * skin shape at fight-camera distance instead of sinking into the body's shade. */
export const CROWD_FACE_BANDS: Readonly<ToonBands> = { steps: 6, shadowLevel: 0.78 };
/** Crowd heads: lighter shade so skin stays clean. */
export const SKIN_BANDS: Readonly<ToonBands> = { steps: 3, shadowLevel: 0.68 };
