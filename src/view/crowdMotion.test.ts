/**
 * Tests for crowd motion on seats built by the real layout functions.
 * A calm crowd only idles, holds its seated posture and sways around each seat's lean, while excitement lifts cheerers most, raises calm arms one after another and leans people in.
 * Heads look around when calm and follow the fight when excited, standing necks sit higher than seated ones, and excitement fades and clamps.
 */
import { describe, expect, it } from 'vitest';
import { seatsOnBenches, standingCrowd, SUIT_COLORS } from './crowdLayout';
import { POSTURE_SHAPES, RISE_PITCH } from './seatedPosture';
import {
  ARM_REST_SHARE, ARM_REST_UNTIL, armsResting, CHEER_ONSET_MIN, CHEER_ONSET_SPAN, cheerOnset, EXCITE_DECAY, EXCITED_PITCH, fightFocus, LOOK_AMOUNT, MAX_WATCH_TURN, nextExcitement, spectatorPose,
  SWAY_ROLL, watchTurn,
} from './crowdMotion';
import { burstArmsUp, burstLevel } from './crowdBursts';

const shapes = Object.values(POSTURE_SHAPES);
const MAX_DROP = Math.max(...shapes.map((p) => p.drop));
const MAX_CHAT = Math.max(...shapes.map((p) => p.chat + p.turn));
const MAX_POSTURE_ROLL = Math.max(...shapes.map((p) => p.roll));
const MAX_POSTURE_PITCH = Math.max(...shapes.map((p) => Math.abs(p.pitch) + p.rock));
const benches = seatsOnBenches([{ top: 0.5, z: -5 }], 6, 0.75, [], SUIT_COLORS);
const standing = standingCrowd([{ x0: -4, x1: 4, y: 0, z: -6, spacing: 0.8, seed: 1 }]);

describe('spectatorPose', () => {
  it('idles within a few centimetres when calm', () => {
    for (const seat of benches) {
      for (const t of [0, 0.4, 1.3]) expect(Math.abs(spectatorPose(seat, t, 0, null).y - seat.y)).toBeLessThan(0.02 + MAX_DROP);
    }
  });

  it('lifts cheering spectators higher than calm ones at full excitement', () => {
    const peak = (cheer: boolean): number => Math.max(...benches.filter((s) => s.look.cheer === cheer)
      .flatMap((s) => [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35].map((t) => spectatorPose(s, t, 1, null).y - s.y)));
    expect(peak(true)).toBeGreaterThan(peak(false));
  });

  it('holds a standing neck higher than a seated one', () => {
    expect(Math.min(...standing.map((s) => spectatorPose(s, 0, 0, null).neck))).toBeGreaterThan(Math.max(...benches.map((s) => spectatorPose(s, 0, 0, null).neck)));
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
  it('looks around (and at a neighbour) when calm and faces the fight when wild', () => {
    for (const seat of benches) {
      for (const t of [0, 0.7, 2.1, 5.3]) {
        expect(Math.abs(spectatorPose(seat, t, 0, null).headTurn)).toBeLessThanOrEqual(LOOK_AMOUNT + MAX_CHAT + 1e-9);
        expect(spectatorPose(seat, t, 1, null).headTurn).toBeCloseTo(0);
      }
    }
  });

  it('turns neighbours out of step', () => {
    const turns = benches.map((s) => spectatorPose(s, 1.5, 0, null).headTurn);
    expect(new Set(turns.map((v) => v.toFixed(3))).size).toBeGreaterThan(1);
  });
});

describe('watching the fight', () => {
  it('turns heads toward the fight, more when excited, within MAX_WATCH_TURN', () => {
    const left = { x: -6, z: 0 };
    for (const seat of benches.filter((s) => s.x > 0)) {
      expect(watchTurn(seat, left)).toBeLessThan(0);
      expect(Math.abs(watchTurn(seat, left))).toBeLessThanOrEqual(MAX_WATCH_TURN + 1e-9);
      expect(spectatorPose(seat, 0, 1, left).headTurn).toBeCloseTo(watchTurn(seat, left));
    }
  });

  it('gives no watch turn without a focus', () => {
    expect(watchTurn(benches[0], null)).toBe(0);
  });

  it('finds the middle of the fighters', () => {
    expect(fightFocus([{ x: -2, z: 1 }, { x: 4, z: 3 }])).toEqual({ x: 1, z: 2 });
    expect(fightFocus([])).toBeNull();
  });
});

describe('arms up and body sway', () => {
  it('keeps calm people calm at rest and puts every arm up at full excitement', () => {
    for (const seat of benches) {
      expect(spectatorPose(seat, 0, 0, null).cheering).toBe((seat.look.cheer && !armsResting(seat, 0, 0)) || burstArmsUp(seat.look.phase, 0));
      expect(spectatorPose(seat, 0, 1, null).cheering).toBe(true);
    }
  });

  it('lets habitual cheerers rest their arms out of step while calm, and never once the crowd is excited', () => {
    const cheerers = benches.filter((s) => s.look.cheer);
    const resting = (t: number): number => cheerers.filter((s) => armsResting(s, t, 0)).length;
    for (const t of [0, 3, 7]) {
      expect(resting(t)).toBeGreaterThan(0);
      expect(resting(t)).toBeLessThan(cheerers.length);
    }
    for (const s of cheerers) expect(armsResting(s, 0, ARM_REST_UNTIL)).toBe(false);
    const seat = cheerers[0]!;
    const samples = Array.from({ length: 400 }, (_, i) => armsResting(seat, i * 0.1, 0)).filter(Boolean).length / 400;
    expect(samples).toBeGreaterThan(ARM_REST_SHARE - 0.1);
    expect(samples).toBeLessThan(ARM_REST_SHARE + 0.1);
  });

  it('raises arms one after another as excitement grows', () => {
    const calm = benches.filter((s) => !s.look.cheer);
    const up = (e: number): number => calm.filter((s) => spectatorPose(s, 0, e, null).cheering).length;
    expect(up(CHEER_ONSET_MIN)).toBeLessThan(up(CHEER_ONSET_MIN + CHEER_ONSET_SPAN / 2));
    expect(up(CHEER_ONSET_MIN + CHEER_ONSET_SPAN / 2)).toBeLessThan(up(CHEER_ONSET_MIN + CHEER_ONSET_SPAN));
    for (const s of calm) expect(cheerOnset(s)).toBeGreaterThanOrEqual(CHEER_ONSET_MIN);
  });

  it('sways around the seat lean and posture, and everyone leans in when excited', () => {
    for (const seat of benches) {
      for (const t of [0, 1.1, 3.7]) expect(Math.abs(spectatorPose(seat, t, 0, null).roll - seat.lean)).toBeLessThanOrEqual(SWAY_ROLL + MAX_POSTURE_ROLL + 1e-9);
      expect(Math.abs(spectatorPose(seat, 0, 0, null).pitch)).toBeLessThanOrEqual(MAX_POSTURE_PITCH + 1e-9);
      expect(spectatorPose(seat, 0, 1, null).pitch).toBeGreaterThan(0);
      expect(spectatorPose(seat, 0, 1, null).pitch).toBeLessThanOrEqual(EXCITED_PITCH + RISE_PITCH + 1e-9);
    }
  });

  it('keeps standing onlookers upright when calm, outside their own short cheer', () => {
    const quiet = standing.filter((s) => burstLevel(s.look.phase, 0) === 0);
    expect(quiet.length).toBeGreaterThan(0);
    for (const seat of quiet) expect(spectatorPose(seat, 0, 0, null).pitch).toBe(0);
  });

  it('keeps a few calm people cheering on their own at any moment, never the whole crowd', () => {
    const crowd = [...benches, ...standing];
    for (const t of [0, 3, 7.5, 19]) {
      const bursting = crowd.filter((s) => burstArmsUp(s.look.phase, t));
      for (const seat of bursting) expect(spectatorPose(seat, t, 0, null).cheering).toBe(true);
      expect(bursting.length).toBeLessThan(crowd.length / 2);
    }
  });

  it('gives seated people more than one posture', () => {
    expect(new Set(benches.map((s) => spectatorPose(s, 0, 0, null).pitch.toFixed(2))).size).toBeGreaterThan(3);
  });
});
