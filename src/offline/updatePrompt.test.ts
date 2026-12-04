/**
 * Tests for the update prompt state machine: a waiting version is offered on the menus and held back during matches.
 * A reload starts only from the player's Reload on a visible prompt, so it can never interrupt a match, and Later
 * hides the prompt until another version is found.
 * The machine is pure, so the tests fold event lists.
 */
import { describe, expect, it } from 'vitest';
import { INITIAL_UPDATE_STATE, promptVisible, shouldReload, stepUpdate, UpdateEvent, UpdatePhase, type UpdateState } from './updatePrompt';

function run(events: readonly UpdateEvent[], from: Readonly<UpdateState> = INITIAL_UPDATE_STATE): Readonly<UpdateState> {
  return events.reduce(stepUpdate, from);
}

describe('update prompt', () => {
  it('shows nothing until a version is found', () => {
    expect(promptVisible(INITIAL_UPDATE_STATE)).toBe(false);
    expect(shouldReload(run([UpdateEvent.Accept]))).toBe(false);
  });

  it('offers a found version on the menus and reloads on Reload', () => {
    const found = run([UpdateEvent.Found]);
    expect(promptVisible(found)).toBe(true);
    const accepted = stepUpdate(found, UpdateEvent.Accept);
    expect(accepted.phase).toBe(UpdatePhase.Reloading);
    expect(shouldReload(accepted)).toBe(true);
    expect(promptVisible(accepted)).toBe(false);
  });

  it('holds a version found mid-match until the match ends', () => {
    const during = run([UpdateEvent.MatchStarted, UpdateEvent.Found]);
    expect(promptVisible(during)).toBe(false);
    expect(promptVisible(stepUpdate(during, UpdateEvent.MatchEnded))).toBe(true);
  });

  it('hides a visible prompt when a match starts and ignores choices during the match', () => {
    const during = run([UpdateEvent.Found, UpdateEvent.MatchStarted]);
    expect(promptVisible(during)).toBe(false);
    expect(stepUpdate(during, UpdateEvent.Accept)).toEqual(during);
    expect(stepUpdate(during, UpdateEvent.Dismiss)).toEqual(during);
    expect(shouldReload(stepUpdate(during, UpdateEvent.Accept))).toBe(false);
  });

  it('never reloads while a match runs, whatever the order of events', () => {
    const events = Object.values(UpdateEvent);
    let states: Readonly<UpdateState>[] = [INITIAL_UPDATE_STATE];
    for (let depth = 0; depth < 4; depth += 1) {
      states = states.flatMap((s) => events.map((e) => stepUpdate(s, e)));
      for (const s of states) if (s.inMatch) expect(shouldReload(s)).toBe(false);
    }
  });

  it('keeps Later until another version is found', () => {
    const later = run([UpdateEvent.Found, UpdateEvent.Dismiss]);
    expect(later.phase).toBe(UpdatePhase.Dismissed);
    expect(promptVisible(run([UpdateEvent.MatchStarted, UpdateEvent.MatchEnded], later))).toBe(false);
    expect(promptVisible(stepUpdate(later, UpdateEvent.Found))).toBe(true);
  });

  it('stays reloading when another version is found', () => {
    const reloading = run([UpdateEvent.Found, UpdateEvent.Accept, UpdateEvent.Found]);
    expect(reloading.phase).toBe(UpdatePhase.Reloading);
  });
});
