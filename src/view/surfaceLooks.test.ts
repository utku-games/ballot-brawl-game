/**
 * Checks the toon ramps of the arcade look: few hard bands on the fighters, softer ones on the kit crowd, one shared fighter ramp.
 * The crowd keeps a lighter shadow on skin than on clothes so heads stay clean behind the fight.
 * Pure data checks with no Three.js.
 */
import { describe, expect, it } from 'vitest';
import { COSTUME_BANDS, CROWD_FACE_BANDS, CROWD_KIT_BANDS, FIGHTER_BANDS, SKIN_BANDS } from './surfaceLooks';

describe('toon ramps', () => {
  it('keeps two to three bands on the fighters and the capsule crowd', () => {
    for (const b of [FIGHTER_BANDS, COSTUME_BANDS, SKIN_BANDS]) {
      expect(b.steps).toBeGreaterThanOrEqual(2);
      expect(b.steps).toBeLessThanOrEqual(3);
    }
  });

  it('shades the kit crowd more softly than the fighters, so it reads as people and not toys', () => {
    expect(CROWD_KIT_BANDS.steps).toBeGreaterThan(FIGHTER_BANDS.steps);
    expect(CROWD_KIT_BANDS.steps).toBeLessThanOrEqual(8);
  });

  it('keeps kit crowd faces lighter than kit crowd bodies and as soft', () => {
    expect(CROWD_FACE_BANDS.shadowLevel).toBeGreaterThan(CROWD_KIT_BANDS.shadowLevel);
    expect(CROWD_FACE_BANDS.steps).toBe(CROWD_KIT_BANDS.steps);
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
