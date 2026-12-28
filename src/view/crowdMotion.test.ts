/**
 * Tests for crowd motion on seats built by the real layout functions.
 * A calm crowd only idles, and excitement lifts cheering spectators more than calm ones.
 * Standing people hold their neck higher than seated ones, heads look around only when calm, and excitement fades and clamps.
 */
import { describe, expect, it } from 'vitest';
import { seatsOnBenches, standingCrowd, SUIT_COLORS } from './crowdLayout';
import { EXCITE_DECAY, LOOK_AMOUNT, nextExcitement, spectatorPose } from './crowdMotion';

const benches = seatsOnBenches([{ top: 0.5, z: -5 }], 6, 0.75, [], SUIT_COLORS);
const standing = standingCrowd([{ x0: -4, x1: 4, y: 0, z: -6, spacing: 0.8, seed: 1 }]);

describe('spectatorPose', () => {
  it('idles within a few centimetres when calm', () => {
    for (const seat of benches) {
      for (const t of [0, 0.4, 1.3]) expect(Math.abs(spectatorPose(seat, t, 0).y - seat.y)).toBeLessThan(0.02);
    }
  });

  it('lifts cheering spectators higher than calm ones at full excitement', () => {
    const peak = (cheer: boolean): number => Math.max(...benches.filter((s) => s.look.cheer === cheer)
      .flatMap((s) => [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35].map((t) => spectatorPose(s, t, 1).y - s.y)));
    expect(peak(true)).toBeGreaterThan(peak(false));
  });

  it('holds a standing neck higher than a seated one', () => {
    expect(Math.min(...standing.map((s) => spectatorPose(s, 0, 0).neck))).toBeGreaterThan(Math.max(...benches.map((s) => spectatorPose(s, 0, 0).neck)));
  });
});

describe('nextExcitement', () => {
  it('fades and clamps', () => {
    expect(nextExcitement(1, 1, 0)).toBeCloseTo(1 - EXCITE_DECAY);
    expect(nextExcitement(0.1, 10, 0)).toBe(0);
    expect(nextExcitement(0.8, 0, 0.5)).toBe(1);
  });
});

describe('head turn', () => {
  it('looks around within LOOK_AMOUNT when calm and faces the fight when wild', () => {
    for (const seat of benches) {
      for (const t of [0, 0.7, 2.1, 5.3]) {
        expect(Math.abs(spectatorPose(seat, t, 0).headTurn)).toBeLessThanOrEqual(LOOK_AMOUNT + 1e-9);
        expect(spectatorPose(seat, t, 1).headTurn).toBeCloseTo(0);
      }
    }
  });

  it('turns neighbours out of step', () => {
    const turns = benches.map((s) => spectatorPose(s, 1.5, 0).headTurn);
    expect(new Set(turns.map((v) => v.toFixed(3))).size).toBeGreaterThan(1);
  });
});
