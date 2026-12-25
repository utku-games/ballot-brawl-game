/**
 * Tests the strike-key limb stretch against the real punch and kick frame data, with no renderer.
 * The striking limb pulls in during the wind-up, is longest on the first active frame and is back at rest once the
 * settle share of recovery has passed.
 * Other moves and other actions never stretch a limb, so idle, walking and hit poses keep their proportions.
 */
import { describe, expect, it } from 'vitest';
import { ActionKind } from '../fight/fightTypes';
import { MoveKind, moveData } from '../fight/moves';
import { FinisherStyle } from '../roster/signatureTypes';
import { KICK_REACH, limbStretch, PUNCH_REACH, REST_STRETCH, WIND_UP_PULL } from './strikeStretch';

const STYLE = FinisherStyle.Smash;

function at(move: MoveKind, frame: number) {
  return limbStretch({ kind: ActionKind.Attack, move, frame, style: STYLE });
}

describe('strike-key limb stretch', () => {
  it('pulls the punching arm in, snaps it long on the first active frame and settles back', () => {
    const m = moveData(MoveKind.Punch, STYLE);
    expect(at(MoveKind.Punch, 0).armR).toBe(1);
    expect(at(MoveKind.Punch, m.startup - 1).armR).toBeLessThan(1);
    expect(at(MoveKind.Punch, m.startup - 1).armR).toBeGreaterThanOrEqual(1 - WIND_UP_PULL);
    expect(at(MoveKind.Punch, m.startup).armR).toBeCloseTo(1 + PUNCH_REACH);
    expect(at(MoveKind.Punch, m.startup).legR).toBe(1);
    expect(at(MoveKind.Punch, m.startup + m.active + m.recovery).armR).toBe(1);
  });

  it('stretches the kicking leg, not the arm', () => {
    const m = moveData(MoveKind.Kick, STYLE);
    const peak = at(MoveKind.Kick, m.startup);
    expect(peak.legR).toBeCloseTo(1 + KICK_REACH);
    expect(peak.armR).toBe(1);
  });

  it('never grows past the peak or shrinks past the wind-up pull over a whole punch', () => {
    const m = moveData(MoveKind.Punch, STYLE);
    for (let f = 0; f <= m.startup + m.active + m.recovery; f += 1) {
      const s = at(MoveKind.Punch, f).armR;
      expect(s).toBeLessThanOrEqual(1 + PUNCH_REACH + 1e-9);
      expect(s).toBeGreaterThanOrEqual(1 - WIND_UP_PULL - 1e-9);
    }
  });

  it('leaves other moves and actions at rest', () => {
    expect(at(MoveKind.Finisher, 5)).toEqual(REST_STRETCH);
    expect(limbStretch({ kind: ActionKind.Hitstun, move: MoveKind.Punch, frame: 5, style: STYLE })).toEqual(REST_STRETCH);
    expect(limbStretch({ kind: ActionKind.Attack, move: null, frame: 5, style: STYLE })).toEqual(REST_STRETCH);
  });
});
