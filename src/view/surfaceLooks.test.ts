/**
 * Tests which toon bands a fighter part gets: the soft skin bands for the skin slot, costume bands for everything else.
 * The rule is shared by the costume builder and the crowd, so a change here changes every figure.
 * Pure mapping; no Three.js.
 */
import { describe, expect, it } from 'vitest';
import { ColorSlot } from './partSpec';
import { bandsForPaint, COSTUME_BANDS, SKIN_BANDS } from './surfaceLooks';

describe('bandsForPaint', () => {
  it('uses skin bands only for the skin slot', () => {
    expect(bandsForPaint(ColorSlot.Skin)).toBe(SKIN_BANDS);
    for (const slot of [ColorSlot.Main, ColorSlot.MainDark, ColorSlot.Accent, ColorSlot.Hair, ColorSlot.Fixed]) {
      expect(bandsForPaint(slot)).toBe(COSTUME_BANDS);
    }
    expect(bandsForPaint(0xffd700)).toBe(COSTUME_BANDS);
  });

  it('keeps few bands and a lighter shadow on skin than on costume', () => {
    for (const b of [COSTUME_BANDS, SKIN_BANDS]) {
      expect(b.steps).toBeGreaterThanOrEqual(2);
      expect(b.steps).toBeLessThanOrEqual(3);
    }
    expect(SKIN_BANDS.shadowLevel).toBeGreaterThan(COSTUME_BANDS.shadowLevel);
  });
});
