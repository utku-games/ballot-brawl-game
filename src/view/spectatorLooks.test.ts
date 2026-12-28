/**
 * Tests for spectator looks, which come from a stable hash of the spectator's id.
 * The same id always gives the same person, and every value stays inside its documented range.
 * Across a crowd, about the documented share cheers and every hair style appears.
 */
import { describe, expect, it } from 'vitest';
import { BUILD_MIN, BUILD_SPAN, CHEER_SHARE, HEIGHT_MIN, HEIGHT_SPAN, HairStyle, SHIRT_COLORS, spectatorLook, MAX_TURN } from './spectatorLooks';

const crowd = Array.from({ length: 400 }, (_, i) => spectatorLook(i));

describe('spectatorLook', () => {
  it('is stable per id and within range', () => {
    expect(spectatorLook(7)).toEqual(spectatorLook(7));
    for (const look of crowd) {
      expect(look.build).toBeGreaterThanOrEqual(BUILD_MIN);
      expect(look.build).toBeLessThanOrEqual(BUILD_MIN + BUILD_SPAN);
      expect(look.height).toBeGreaterThanOrEqual(HEIGHT_MIN);
      expect(look.height).toBeLessThanOrEqual(HEIGHT_MIN + HEIGHT_SPAN);
      expect(SHIRT_COLORS).toContain(look.shirt);
      expect(Math.abs(look.turn)).toBeLessThanOrEqual(MAX_TURN);
    }
  });

  it('varies the crowd', () => {
    const cheering = crowd.filter((l) => l.cheer).length / crowd.length;
    expect(Math.abs(cheering - CHEER_SHARE)).toBeLessThan(0.08);
    expect(new Set(crowd.map((l) => l.hair))).toEqual(new Set(Object.values(HairStyle)));
    expect(new Set(crowd.map((l) => l.shirt)).size).toBe(SHIRT_COLORS.length);
  });

  it('keeps bodies within everyday proportions', () => {
    expect(BUILD_MIN).toBeGreaterThanOrEqual(0.85);
    expect(BUILD_MIN + BUILD_SPAN).toBeLessThanOrEqual(1.15);
    expect(HEIGHT_MIN + HEIGHT_SPAN).toBeLessThanOrEqual(1.1);
  });
});
