/**
 * Input buffering for attack presses: a Punch, Kick or Special pressed while the fighter cannot act is remembered briefly.
 * On the first tick the fighter can act again the remembered press is replayed, unless a fresh press arrives that tick, and it expires after PRESS_BUFFER_TICKS.
 * The buffer lives in FighterState, so replays, online play and the state hash stay deterministic; everything here is pure.
 */
import { PRESS_BUFFER_TICKS } from './fightConstants';
import { BufferedPress, type FighterInput, type FighterState } from './fightTypes';

/** The attack press in this input, in the same priority as the action chooser (Special, then Punch, then Kick). */
export function attackPress(input: Readonly<FighterInput>): BufferedPress | null {
  if (input.special) return BufferedPress.Special;
  if (input.punch) return BufferedPress.Punch;
  if (input.kick) return BufferedPress.Kick;
  return null;
}

/** For a fighter that cannot act this tick: remembers a fresh attack press, or counts the remembered one down. */
export function holdPress(f: FighterState, input: Readonly<FighterInput>): void {
  const press = attackPress(input);
  if (press !== null) {
    f.bufferedPress = press;
    f.bufferTicks = PRESS_BUFFER_TICKS;
    return;
  }
  if (f.bufferTicks > 0) f.bufferTicks -= 1;
  if (f.bufferTicks === 0) f.bufferedPress = null;
}

/** For a fighter that can act this tick: the input with the remembered press added when no fresh one came; clears the buffer. */
export function releasePress(f: FighterState, input: Readonly<FighterInput>): Readonly<FighterInput> {
  const buffered = f.bufferedPress;
  f.bufferedPress = null;
  f.bufferTicks = 0;
  if (buffered === null || attackPress(input) !== null) return input;
  return { ...input, [buffered]: true };
}
