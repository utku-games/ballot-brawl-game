/**
 * Tests for spectator looks, which come from a stable hash of the spectator's id.
 * The same id always gives the same person, and every value stays inside its documented range.
 * Across a crowd, about the documented share cheers and every hair style appears.
 */
import { describe, expect, it } from 'vitest';
import { CHEER_SHARE, HairStyle, spectatorLook, MAX_TURN } from './spectatorLooks';

const crowd = Array.from({ length: 400 }, (_, i) => spectatorLook(i));

describe('spectatorLook', () => {
  it('is stable per id and within range', () => {
    expect(spectatorLook(7)).toEqual(spectatorLook(7));
    for (const look of crowd) {
      expect(look.build).toBeGreaterThanOrEqual(0.78);
      expect(look.build).toBeLessThanOrEqual(1.28);
      expect(look.height).toBeGreaterThanOrEqual(0.86);
      expect(look.height).toBeLessThanOrEqual(1.16);
      expect(Math.abs(look.turn)).toBeLessThanOrEqual(MAX_TURN);
    }
  });

  it('varies the crowd', () => {
    const cheering = crowd.filter((l) => l.cheer).length / crowd.length;
    expect(Math.abs(cheering - CHEER_SHARE)).toBeLessThan(0.08);
    expect(new Set(crowd.map((l) => l.hair))).toEqual(new Set(Object.values(HairStyle)));
  });
});
