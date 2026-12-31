/**
 * Tests the per-arena contact shade scale: full strength on the bright floors, capped on the dark ones.
 * The cap keeps the disc's 0.9 core at 55 to 60% darkening, so the pool reads as shade, not a hole.
 * Every arena has a scale within (0, 1].
 */
import { describe, expect, it } from 'vitest';
import { ARENA_ORDER, ArenaKind } from './arenaKinds';
import { BLOB_CORE_ALPHA } from './blobShade';
import { contactShadeScale } from './contactStrength';

const MIN_DARKENING = 0.55;
const MAX_DARKENING = 0.6;

describe('contactShadeScale', () => {
  it('keeps full strength on wood, tile and marble', () => {
    for (const arena of [ArenaKind.Parliament, ArenaKind.PollingStation, ArenaKind.Museum]) expect(contactShadeScale(arena)).toBe(1);
  });

  it('caps the core darkening near 55 to 60% on the dark floors', () => {
    for (const arena of [ArenaKind.TradingFloor, ArenaKind.Studio, ArenaKind.Rooftop]) {
      const core = BLOB_CORE_ALPHA * contactShadeScale(arena);
      expect(core).toBeGreaterThanOrEqual(MIN_DARKENING);
      expect(core).toBeLessThanOrEqual(MAX_DARKENING);
    }
  });

  it('gives every arena a scale within (0, 1]', () => {
    for (const arena of ARENA_ORDER) {
      expect(contactShadeScale(arena)).toBeGreaterThan(0);
      expect(contactShadeScale(arena)).toBeLessThanOrEqual(1);
    }
  });
});
