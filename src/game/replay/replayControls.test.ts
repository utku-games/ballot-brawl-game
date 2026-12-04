/**
 * Tests for the replay viewer state and texts: play/pause toggles, speed cycles back to normal, restart keeps the speed.
 * Button labels follow the state, and every replay failure has a player-facing sentence.
 * Errors that are not ReplayErrors are explained as a damaged link.
 */
import { describe, expect, it } from 'vitest';
import { RosterDataError, ReplayError, ReplayFailure } from '../../core/errors';
import {
  nextSpeed, playLabel, restarted, SPEEDS, speedLabel, speedOf, START_CONTROLS, togglePlaying,
} from './replayControls';
import { replayErrorText, replayFailureText } from './replayText';

describe('replay controls', () => {
  it('starts playing at normal speed', () => {
    expect(START_CONTROLS.playing).toBe(true);
    expect(speedOf(START_CONTROLS)).toBe(1);
    expect(playLabel(START_CONTROLS)).toBe('Pause');
    expect(speedLabel(START_CONTROLS)).toBe('1x');
  });

  it('toggles play and pause', () => {
    const paused = togglePlaying(START_CONTROLS);
    expect(paused.playing).toBe(false);
    expect(playLabel(paused)).toBe('Play');
    expect(togglePlaying(paused).playing).toBe(true);
  });

  it('cycles through every speed and back', () => {
    let s = START_CONTROLS;
    const seen: number[] = [];
    for (let i = 0; i < SPEEDS.length; i += 1) {
      seen.push(speedOf(s));
      s = nextSpeed(s);
    }
    expect(seen).toEqual([...SPEEDS]);
    expect(speedOf(s)).toBe(SPEEDS[0]);
    expect(speedLabel(nextSpeed(START_CONTROLS))).toBe('2x');
  });

  it('restarts playing at the chosen speed', () => {
    const s = restarted(togglePlaying(nextSpeed(START_CONTROLS)));
    expect(s.playing).toBe(true);
    expect(speedOf(s)).toBe(SPEEDS[1]);
  });
});

describe('replay texts', () => {
  it('explains every failure', () => {
    for (const f of Object.values(ReplayFailure)) expect(replayFailureText(f).length).toBeGreaterThan(0);
    expect(new Set(Object.values(ReplayFailure).map(replayFailureText)).size).toBe(Object.values(ReplayFailure).length);
  });

  it('explains other errors as a damaged link', () => {
    expect(replayErrorText(new ReplayError(ReplayFailure.TooLong, 'x'))).toBe(replayFailureText(ReplayFailure.TooLong));
    expect(replayErrorText(new RosterDataError('x'))).toBe(replayFailureText(ReplayFailure.Corrupt));
    expect(replayErrorText('nonsense')).toBe(replayFailureText(ReplayFailure.Corrupt));
  });
});
