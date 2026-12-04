/**
 * Tests for the announcer call-outs that drive the HUD banner and the subtitle captions.
 * A finisher swing and a fighter's own signature special produce a banner with the move's name and a caption naming the fighter.
 * Ordinary swings, another fighter's special mechanic and other events produce nothing.
 */
import { describe, expect, it } from 'vitest';
import { duel } from '../fight/testFight';
import { MoveKind } from '../fight/moves';
import type { FightEvent, MatchState } from '../fight/fightTypes';
import { fighterById } from '../roster/roster';
import { signatureSpecialOf } from '../roster/signatureSpecials';
import { calloutFor, exclaim } from './callouts';

const FIGHTER = 'donald-trump';

/** A duel whose first fighter is a real roster fighter with their own signature special. */
function match(): MatchState {
  const state = duel(3);
  const [a] = state.fighters;
  a.fighterId = FIGHTER;
  a.profile = { ...a.profile, special: signatureSpecialOf(FIGHTER).move };
  return state;
}

const swing = (state: MatchState, move: MoveKind): FightEvent => ({ kind: 'swing', attacker: state.fighters[0].slotId, move });

describe('calloutFor', () => {
  it('calls out a finisher with the fighter name in the caption', () => {
    const state = match();
    const def = fighterById(FIGHTER);
    expect(calloutFor(state, swing(state, MoveKind.Finisher))).toEqual({ banner: `${def.finisher}!`, caption: `${def.name}: ${def.finisher}!` });
  });

  it('calls out the fighter own signature special', () => {
    const state = match();
    const name = exclaim(signatureSpecialOf(FIGHTER).name);
    expect(calloutFor(state, swing(state, signatureSpecialOf(FIGHTER).move))).toEqual({ banner: name, caption: `${fighterById(FIGHTER).name}: ${name}` });
  });

  it('says nothing for ordinary swings, other specials and other events', () => {
    const state = match();
    const other = signatureSpecialOf(FIGHTER).move === MoveKind.Bite ? MoveKind.Grab : MoveKind.Bite;
    expect(calloutFor(state, swing(state, MoveKind.Punch))).toBeNull();
    expect(calloutFor(state, swing(state, other))).toBeNull();
    expect(calloutFor(state, { kind: 'taunt', fighter: state.fighters[0].slotId })).toBeNull();
    expect(calloutFor(state, { kind: 'swing', attacker: 'nobody', move: MoveKind.Finisher })).toBeNull();
  });
});

describe('exclaim', () => {
  it('adds one exclamation mark at most', () => {
    expect(exclaim('Mic Drop')).toBe('Mic Drop!');
    expect(exclaim('Objection!')).toBe('Objection!');
  });
});
