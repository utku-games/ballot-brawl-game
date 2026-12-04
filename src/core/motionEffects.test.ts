/**
 * Tests for the motion effect strengths chosen by the Reduced motion setting.
 * Full motion keeps the original flash, shake, zoom, slow motion and knockout replay; reduced motion tones each down.
 * The returned object is a copy, so a caller cannot change the shared presets.
 */
import { describe, expect, it } from 'vitest';
import { FULL_MOTION, motionEffects, REDUCED_MOTION } from './motionEffects';

describe('motionEffects', () => {
  it('keeps the original effects at full motion', () => {
    expect(motionEffects(false)).toEqual({ flash: 1, shake: 1, zoom: 1, slowMotionScale: 0.3, slowMotionSeconds: 0.9, knockoutReplay: true });
  });

  it('reduces every effect with reduced motion', () => {
    const full = motionEffects(false);
    const reduced = motionEffects(true);
    expect(reduced.flash).toBeGreaterThan(0);
    expect(reduced.flash).toBeLessThan(full.flash);
    expect(reduced.shake).toBe(0);
    expect(reduced.zoom).toBe(0);
    expect(reduced.slowMotionScale).toBe(1);
    expect(reduced.slowMotionSeconds).toBe(0);
    expect(reduced.knockoutReplay).toBe(false);
  });

  it('returns copies of the presets', () => {
    const effects = motionEffects(true);
    effects.flash = 1;
    expect(REDUCED_MOTION.flash).not.toBe(1);
    expect(motionEffects(false)).not.toBe(FULL_MOTION);
  });
});
