/**
 * Tests the attack press buffer on its own and in real matches: a press made while the fighter is busy fires when it can act again.
 * Presses older than PRESS_BUFFER_TICKS are dropped, a fresh press on the free tick wins over the buffered one, and Special keeps priority over Punch and Kick.
 * Matches use the neutral test profile so move timings come from the real frame data.
 */
import { describe, expect, it } from 'vitest';
import { PRESS_BUFFER_TICKS } from './fightConstants';
import { ActionKind, BufferedPress, IDLE_INPUT, type FighterInput, type MatchState } from './fightTypes';
import { MoveKind, moveData, moveDuration } from './moves';
import { attackPress, holdPress, releasePress } from './pressBuffer';
import { hashState } from '../game/replay/stateHash';
import { duel, input, run } from './testFight';

const PUNCH = input({ punch: true });
const KICK = input({ kick: true });
const SPECIAL = input({ special: true });

function swingsOf(events: MatchState['events'], attacker: string): MoveKind[] {
  return events.flatMap((e) => (e.kind === 'swing' && e.attacker === attacker ? [e.move] : []));
}

/** A duel too far apart to trade hits, with fighter 0 just starting a Punch; returns the state and the punch length. */
function punching(): { state: MatchState; length: number } {
  const start = run(duel(6), 1, [PUNCH, IDLE_INPUT]).state;
  const length = moveDuration(moveData(MoveKind.Punch, start.fighters[0]!.profile.finisher));
  return { state: start, length };
}

interface PressResult {
  events: MatchState['events'];
  length: number;
}

/** Waits `before` ticks into the punch, presses `press` once, then idles until well after the punch ends. */
function pressDuringPunch(press: FighterInput, before: number): PressResult {
  const { state, length } = punching();
  const waited = run(state, before, [IDLE_INPUT, IDLE_INPUT]);
  const pressed = run(waited.state, 1, [press, IDLE_INPUT]);
  const rest = run(pressed.state, length, [IDLE_INPUT, IDLE_INPUT]);
  return { events: [...pressed.events, ...rest.events], length };
}

describe('attackPress', () => {
  it('follows the action priority: Special, then Punch, then Kick', () => {
    expect(attackPress(input({ punch: true, kick: true, special: true }))).toBe(BufferedPress.Special);
    expect(attackPress(input({ punch: true, kick: true }))).toBe(BufferedPress.Punch);
    expect(attackPress(KICK)).toBe(BufferedPress.Kick);
    expect(attackPress(input({ taunt: true, defend: true }))).toBeNull();
  });
});

describe('holdPress and releasePress', () => {
  it('remembers a press for PRESS_BUFFER_TICKS and then forgets it', () => {
    const f = duel(6).fighters[0]!;
    holdPress(f, KICK);
    expect([f.bufferedPress, f.bufferTicks]).toEqual([BufferedPress.Kick, PRESS_BUFFER_TICKS]);
    for (let i = 0; i < PRESS_BUFFER_TICKS; i += 1) holdPress(f, IDLE_INPUT);
    expect([f.bufferedPress, f.bufferTicks]).toEqual([null, 0]);
  });

  it('replays the remembered press once and clears it', () => {
    const f = duel(6).fighters[0]!;
    holdPress(f, SPECIAL);
    expect(releasePress(f, IDLE_INPUT).special).toBe(true);
    expect(releasePress(f, IDLE_INPUT).special).toBe(false);
  });

  it('lets a fresh press win over the remembered one', () => {
    const f = duel(6).fighters[0]!;
    holdPress(f, SPECIAL);
    const out = releasePress(f, PUNCH);
    expect([out.punch, out.special, f.bufferedPress]).toEqual([true, false, null]);
  });

  it('keeps the newest press while busy', () => {
    const f = duel(6).fighters[0]!;
    holdPress(f, PUNCH);
    holdPress(f, KICK);
    expect(f.bufferedPress).toBe(BufferedPress.Kick);
  });
});

describe('buffered presses in a match', () => {
  it('fires a Special pressed in the last ticks of a Punch when the Punch ends', () => {
    const probe = punching();
    const r = pressDuringPunch(SPECIAL, probe.length - 3);
    const swings = swingsOf(r.events, 't0s0');
    expect(swings).toHaveLength(1);
    expect(swings[0]).toBe(probe.state.fighters[0]!.profile.special);
  });

  it('fires a buffered Punch and a buffered Kick the same way', () => {
    const probe = punching();
    expect(swingsOf(pressDuringPunch(PUNCH, probe.length - 3).events, 't0s0')).toEqual([MoveKind.Punch]);
    expect(swingsOf(pressDuringPunch(KICK, probe.length - 3).events, 't0s0')).toHaveLength(1);
  });

  it('drops a press made longer than the buffer window before the fighter is free', () => {
    const probe = punching();
    expect(probe.length).toBeGreaterThan(PRESS_BUFFER_TICKS + 2);
    expect(swingsOf(pressDuringPunch(SPECIAL, 0).events, 't0s0')).toEqual([]);
  });

  it('leaves no buffered press behind once it has fired', () => {
    const probe = punching();
    const { state } = probe;
    const waited = run(state, probe.length - 3, [IDLE_INPUT, IDLE_INPUT]);
    const after = run(run(waited.state, 1, [SPECIAL, IDLE_INPUT]).state, 3, [IDLE_INPUT, IDLE_INPUT]).state.fighters[0]!;
    expect(after.action.kind).toBe(ActionKind.Attack);
    expect([after.bufferedPress, after.bufferTicks]).toEqual([null, 0]);
  });

  it('fires a press made exactly PRESS_BUFFER_TICKS before the free tick and drops one a tick earlier', () => {
    const probe = punching();
    const free = probe.length - 1;
    expect(swingsOf(pressDuringPunch(PUNCH, free - PRESS_BUFFER_TICKS).events, 't0s0')).toEqual([MoveKind.Punch]);
    expect(swingsOf(pressDuringPunch(PUNCH, free - PRESS_BUFFER_TICKS - 1).events, 't0s0')).toEqual([]);
  });

  it('produces identical state hashes for two identical runs with buffered presses', () => {
    const go = (): number => {
      const probe = punching();
      const waited = run(probe.state, probe.length - 3, [IDLE_INPUT, IDLE_INPUT]);
      return hashState(run(run(waited.state, 1, [SPECIAL, KICK]).state, 40, [IDLE_INPUT, IDLE_INPUT]).state);
    };
    expect(go()).toBe(go());
  });
});
