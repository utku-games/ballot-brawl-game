/**
 * Checks the toon ramps of the arcade look: few hard bands everywhere and one shared ramp for every fighter surface.
 * The crowd keeps a lighter shadow on skin than on clothes so heads stay clean behind the fight.
 * Pure data checks with no Three.js.
 */
import { describe, expect, it } from 'vitest';
import { COSTUME_BANDS, CROWD_KIT_BANDS, FIGHTER_BANDS, SKIN_BANDS } from './surfaceLooks';

describe('toon ramps', () => {
  it('keeps two to three bands on every ramp', () => {
    for (const b of [FIGHTER_BANDS, COSTUME_BANDS, SKIN_BANDS, CROWD_KIT_BANDS]) {
      expect(b.steps).toBeGreaterThanOrEqual(2);
      expect(b.steps).toBeLessThanOrEqual(3);
    }
  });

  it('lights crowd skin more than crowd clothes and fighters between them', () => {
    expect(SKIN_BANDS.shadowLevel).toBeGreaterThan(COSTUME_BANDS.shadowLevel);
    expect(FIGHTER_BANDS.shadowLevel).toBeGreaterThan(COSTUME_BANDS.shadowLevel);
    expect(FIGHTER_BANDS.shadowLevel).toBeLessThan(SKIN_BANDS.shadowLevel);
  });

  it('shades the kit crowd softer than the fighters, so it never out-contrasts the fight', () => {
    expect(CROWD_KIT_BANDS.shadowLevel).toBeGreaterThan(FIGHTER_BANDS.shadowLevel);
  });
});
