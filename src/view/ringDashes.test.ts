/**
 * Tests for the dashed floor ring arcs that code each team without colour.
 * Every team must get a distinct dash count, and the dashes must be evenly spaced with real gaps between them.
 * A single dash is the whole solid ring.
 */
import { describe, expect, it } from 'vitest';
import { TeamShape } from '../core/teamMarkers';
import { RING_DASHES, ringDashArcs } from './bobbleheadParts';

const FULL_TURN = Math.PI * 2;

describe('ringDashArcs', () => {
  it('draws one solid ring for a single dash', () => {
    expect(ringDashArcs(1)).toEqual([{ start: 0, length: FULL_TURN }]);
  });

  it('spaces dashes evenly with gaps', () => {
    const arcs = ringDashArcs(4);
    expect(arcs).toHaveLength(4);
    const period = FULL_TURN / 4;
    arcs.forEach((a, i) => {
      expect(a.length).toBeLessThan(period);
      expect(a.start).toBeGreaterThan(i * period);
      expect(a.start + a.length).toBeLessThan((i + 1) * period);
    });
  });

  it('gives every team shape a distinct dash count', () => {
    const counts = Object.values(TeamShape).map((s) => RING_DASHES[s]);
    expect(new Set(counts).size).toBe(counts.length);
  });
});
