/**
 * Tests for seated posture on seats built by the real layout function.
 * A bench shows every posture, calm offsets stay within each posture's shape, and a calm crowd never rises.
 * Big hits raise people one after another, fully up at full excitement, with postures fading out as they rise.
 */
import { describe, expect, it } from 'vitest';
import { seatsOnBenches, SUIT_COLORS } from './crowdLayout';
import {
  POSTURE_SHAPES, POSTURES, RISE_LIFT, RISE_ONSET_MIN, RISE_ONSET_SPAN, RISE_PITCH, riseAmount, riseOnset, seatedOffset, seatedPosture,
} from './seatedPosture';

const phases = seatsOnBenches([{ top: 0.5, z: -5 }, { top: 0.9, z: -6 }], 8, 0.75, [], SUIT_COLORS).map((s) => s.look.phase);

describe('seatedPosture', () => {
  it('uses every posture across two rows of benches', () => {
    expect(new Set(phases.map(seatedPosture))).toEqual(new Set(POSTURES));
  });

  it('is stable for a seat', () => {
    for (const p of phases) expect(seatedPosture(p)).toBe(seatedPosture(p));
  });
});

describe('seatedOffset', () => {
  it('stays within the posture shape and never rises while calm', () => {
    for (const p of phases) {
      const shape = POSTURE_SHAPES[seatedPosture(p)];
      for (const t of [0, 1.7, 4.2]) {
        const o = seatedOffset(p, t, 0);
        expect(o.rise).toBe(0);
        expect(Math.abs(o.pitch - shape.pitch)).toBeLessThanOrEqual(shape.rock + 1e-9);
        expect(Math.abs(o.roll)).toBeCloseTo(shape.roll);
        expect(Math.abs(o.chat)).toBeLessThanOrEqual(shape.chat + 1e-9);
        expect(Math.abs(o.turn)).toBeLessThanOrEqual(shape.turn + 1e-9);
        expect(o.lift).toBeCloseTo(-shape.drop);
      }
    }
  });

  it('puts everyone fully up at full excitement, with no posture left', () => {
    for (const p of phases) {
      const o = seatedOffset(p, 0, 1);
      expect(o.rise).toBe(1);
      expect(o.lift).toBeCloseTo(RISE_LIFT);
      expect(o.pitch).toBeCloseTo(RISE_PITCH);
      expect(o.roll).toBeCloseTo(0);
      expect(o.chat).toBeCloseTo(0);
      expect(o.turn).toBeCloseTo(0);
    }
  });

  it('raises people one after another as excitement grows', () => {
    const up = (e: number): number => phases.filter((p) => riseAmount(p, e) > 0).length;
    expect(up(RISE_ONSET_MIN)).toBe(0);
    expect(up(RISE_ONSET_MIN + RISE_ONSET_SPAN / 2)).toBeGreaterThan(0);
    expect(up(RISE_ONSET_MIN + RISE_ONSET_SPAN / 2)).toBeLessThan(phases.length);
    for (const p of phases) expect(riseOnset(p)).toBeLessThanOrEqual(RISE_ONSET_MIN + RISE_ONSET_SPAN);
  });
});
