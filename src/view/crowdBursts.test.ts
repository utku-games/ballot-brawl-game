/**
 * Tests for calm-crowd bursts: each spectator's short cheer stays within its length and level, and recurs on their own cycle.
 * Neighbours with different phases burst at different times, and over a long span a crowd's share bursting at once stays small.
 * Everything is pure, so exact times and phases are checked directly.
 */
import { describe, expect, it } from 'vitest';
import { BURST_LENGTH, BURST_LEVEL, BURST_PERIOD, BURST_SPREAD, burstArmsUp, burstEnvelope, burstLevel } from './crowdBursts';

const STEP = 0.05;
const phases = Array.from({ length: 40 }, (_, i) => i * 0.913);
const times = (span: number): number[] => Array.from({ length: Math.round(span / STEP) }, (_, i) => i * STEP);

describe('burstEnvelope', () => {
  it('stays between 0 and 1 and the level within BURST_LEVEL', () => {
    for (const p of phases.slice(0, 5)) for (const t of times(30)) {
      const e = burstEnvelope(p, t);
      expect(e).toBeGreaterThanOrEqual(0);
      expect(e).toBeLessThanOrEqual(1);
      expect(burstLevel(p, t)).toBeLessThanOrEqual(BURST_LEVEL + 1e-9);
    }
  });

  it('bursts once per cycle for about BURST_LENGTH seconds', () => {
    for (const p of phases.slice(0, 8)) {
      const on = times(BURST_PERIOD + BURST_SPREAD).filter((t) => burstEnvelope(p, t) > 0).length * STEP;
      expect(on).toBeGreaterThan(BURST_LENGTH * 0.8);
      expect(on).toBeLessThan(BURST_LENGTH * 2.2);
    }
  });

  it('keeps the share of a crowd with arms up from bursts small but above zero over time', () => {
    const span = times(60);
    const shares = span.map((t) => phases.filter((p) => burstArmsUp(p, t)).length / phases.length);
    const mean = shares.reduce((a, b) => a + b, 0) / shares.length;
    expect(mean).toBeGreaterThan(0.03);
    expect(mean).toBeLessThan(0.2);
    expect(Math.max(...shares)).toBeLessThan(0.5);
  });
});
