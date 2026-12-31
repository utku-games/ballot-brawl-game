/**
 * Tests for the spectator body picker: every pose gets a body made for it, and the body value spreads crowds over all of them.
 * Seated spectators never wear a standing body or the reverse, and cheering ones always raise a fist.
 * The kit's node list must hold every body the picker can return, or the kit would fail to load.
 */
import { describe, expect, it } from 'vitest';
import { SEATED_CALM, SEATED_CHEER, STANDING_CALM, STANDING_CHEER, spectatorBody } from './spectatorBodies';
import { SpectatorNode } from './spectatorKit';

const SAMPLES = 64;
const values = Array.from({ length: SAMPLES }, (_, i) => i / SAMPLES);

describe('spectatorBody', () => {
  it('gives seated people seated bodies and standing people standing ones', () => {
    for (const v of values) {
      expect(spectatorBody(false, false, v)).toMatch(/^spectator_seated/);
      expect(spectatorBody(true, true, v)).toMatch(/^spectator_standing/);
    }
  });

  it('uses every body of each pose list across the crowd', () => {
    for (const [standing, cheer, list] of [[false, false, SEATED_CALM], [false, true, SEATED_CHEER], [true, false, STANDING_CALM], [true, true, STANDING_CHEER]] as const) {
      expect(new Set(values.map((v) => spectatorBody(standing, cheer, v)))).toEqual(new Set(list));
    }
  });

  it('only cheering bodies raise a fist', () => {
    const cheering = new Set([SpectatorNode.SeatedCheer, SpectatorNode.SeatedPoint, SpectatorNode.SeatedWave, SpectatorNode.StandingCheer, SpectatorNode.StandingPoint]);
    for (const v of values) {
      for (const standing of [true, false]) {
        expect(cheering.has(spectatorBody(standing, false, v))).toBe(false);
        expect(cheering.has(spectatorBody(standing, true, v))).toBe(true);
      }
    }
  });

  it('returns only nodes the kit carries', () => {
    const nodes = new Set<string>(Object.values(SpectatorNode));
    for (const list of [SEATED_CALM, SEATED_CHEER, STANDING_CALM, STANDING_CHEER]) for (const n of list) expect(nodes.has(n)).toBe(true);
  });
});
