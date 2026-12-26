/**
 * Tests the directed camera shots: the intro visits every fighter from left to right and hands back to the fight camera.
 * A super pushes in on its attacker with a tilt that settles and then lets go, and the win orbits the winners.
 * It also checks the cue order (a super over the win, the win over the intro) and that Reduced motion turns shots off.
 */
import { describe, expect, it } from 'vitest';
import {
  DirectorCues, INTRO_CLOSEUP_SHARE, SUPER_IN_SECONDS, SUPER_SECONDS, VICTORY_EASE_SECONDS, introShot, scaleShot, superShot, victoryShot,
  type FloorPoint,
} from './cameraDirector';

const INTRO = 2.2;
const LEFT: FloorPoint = { x: -3, z: 0 };
const RIGHT: FloorPoint = { x: 3, z: 0.5 };
const STEP = 0.01;

describe('introShot', () => {
  it('closes in on each fighter from left to right, then returns to the fight camera', () => {
    const beat = (INTRO * INTRO_CLOSEUP_SHARE) / 2;
    expect(introShot(beat * 0.5, INTRO, [RIGHT, LEFT])).toMatchObject({ weight: 1, focusX: LEFT.x });
    expect(introShot(beat * 1.5, INTRO, [RIGHT, LEFT])).toMatchObject({ weight: 1, focusX: RIGHT.x });
    expect(introShot(INTRO - STEP, INTRO, [LEFT, RIGHT]).weight).toBeLessThan(STEP * 10);
    expect(introShot(INTRO, INTRO, [LEFT, RIGHT]).weight).toBe(0);
  });

  it('cuts between close-ups and pans back to the fight without a cut', () => {
    const beat = (INTRO * INTRO_CLOSEUP_SHARE) / 2;
    expect(introShot(beat * 0.5, INTRO, [LEFT, RIGHT]).take).toBe(1);
    expect(introShot(beat * 1.5, INTRO, [LEFT, RIGHT]).take).toBe(2);
    expect(introShot(INTRO - STEP, INTRO, [LEFT, RIGHT]).take).toBe(0);
  });

  it('swings the camera to the outer side of the fighter in close-up', () => {
    expect(introShot(0, INTRO, [LEFT, RIGHT]).orbit).toBeLessThan(0);
    expect(introShot(INTRO * INTRO_CLOSEUP_SHARE - STEP, INTRO, [LEFT, RIGHT]).orbit).toBeGreaterThan(0);
  });
});

describe('superShot', () => {
  it('pushes in fast, tilts, settles and lets go', () => {
    expect(superShot(0, RIGHT).weight).toBe(0);
    const held = superShot(SUPER_IN_SECONDS, RIGHT);
    expect(held.weight).toBe(1);
    expect(held.focusX).toBe(RIGHT.x);
    expect(Math.abs(superShot(STEP, RIGHT).roll)).toBeGreaterThan(Math.abs(superShot(SUPER_SECONDS / 2, RIGHT).roll));
    expect(superShot(SUPER_SECONDS, RIGHT).weight).toBe(0);
  });
});

describe('victoryShot', () => {
  it('eases in on the winners and keeps orbiting', () => {
    const shot = victoryShot(VICTORY_EASE_SECONDS, [LEFT, RIGHT]);
    expect(shot.weight).toBe(1);
    expect(shot.focusX).toBeCloseTo(0);
    expect(Math.abs(victoryShot(2, [LEFT]).orbit)).toBeGreaterThan(Math.abs(shot.orbit));
    expect(victoryShot(1, []).weight).toBe(0);
  });
});

describe('DirectorCues', () => {
  const positions = new Map<string, FloorPoint>([['a', LEFT], ['b', RIGHT]]);

  it('plays a super over the win and the win over the intro, then clears the ending for a replay', () => {
    const cues = new DirectorCues();
    cues.cueIntro(0, INTRO, ['a', 'b']);
    expect(cues.shotAt(0.1, positions).focusX).toBe(LEFT.x);
    cues.cueVictory(5, ['b']);
    expect(cues.shotAt(6, positions).focusX).toBe(RIGHT.x);
    cues.cueSuper(6, 'a');
    expect(cues.shotAt(6 + SUPER_IN_SECONDS, positions).focusX).toBe(LEFT.x);
    expect(cues.shotAt(6 + SUPER_SECONDS + STEP, positions).focusX).toBe(RIGHT.x);
    cues.clearEnding();
    cues.endIntro();
    expect(cues.shotAt(7, positions).weight).toBe(0);
  });

  it('turns every shot off at zero strength (Reduced motion)', () => {
    expect(scaleShot(superShot(SUPER_IN_SECONDS, LEFT), 0).weight).toBe(0);
  });
});
