/**
 * Tests for the Reduced motion setting rules: parsing a stored value, the system default and the title toggle.
 * A missing or corrupt value follows the system's prefers-reduced-motion; an explicit choice wins over it.
 * Toggling always stores the explicit opposite of what is in effect, so one press visibly flips the setting.
 */
import { describe, expect, it } from 'vitest';
import { DEFAULT_MOTION, isReducedMotion, MotionPreference, parseMotion, toggleMotion } from './motionSetting';

describe('parseMotion', () => {
  it.each(Object.values(MotionPreference))('keeps %s', (value) => {
    expect(parseMotion(value)).toBe(value);
  });

  it.each([undefined, null, 'slow', 3, {}, true])('falls back to following the system for %s', (raw) => {
    expect(parseMotion(raw)).toBe(DEFAULT_MOTION);
    expect(DEFAULT_MOTION).toBe(MotionPreference.System);
  });
});

describe('isReducedMotion', () => {
  it('follows the system by default', () => {
    expect(isReducedMotion(MotionPreference.System, true)).toBe(true);
    expect(isReducedMotion(MotionPreference.System, false)).toBe(false);
  });

  it('lets an explicit choice win over the system', () => {
    expect(isReducedMotion(MotionPreference.Full, true)).toBe(false);
    expect(isReducedMotion(MotionPreference.Reduced, false)).toBe(true);
  });
});

describe('toggleMotion', () => {
  it('stores the opposite of what is in effect', () => {
    expect(toggleMotion(MotionPreference.System, true)).toBe(MotionPreference.Full);
    expect(toggleMotion(MotionPreference.System, false)).toBe(MotionPreference.Reduced);
    expect(toggleMotion(MotionPreference.Reduced, false)).toBe(MotionPreference.Full);
    expect(toggleMotion(MotionPreference.Full, true)).toBe(MotionPreference.Reduced);
  });

  it('flips the effective setting on every press', () => {
    for (const system of [true, false]) {
      let preference = MotionPreference.System;
      for (let press = 0; press < 3; press += 1) {
        const before = isReducedMotion(preference, system);
        preference = toggleMotion(preference, system);
        expect(isReducedMotion(preference, system)).toBe(!before);
      }
    }
  });
});
