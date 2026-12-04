/**
 * Tests for the portal lifecycle reducer: loading is reported once, gameplay starts only after loading and while a
 * match is in play, and starts and stops always alternate.
 * A rewarded ad stops gameplay before it is requested and sends nothing while it runs.
 * Each test feeds a list of events and checks the calls that come out.
 */
import { describe, expect, it } from 'vitest';
import { INITIAL_LIFECYCLE, LifecycleEvent as E, PortalCall as C, stepLifecycle, type LifecycleEvent } from './portalLifecycle';

/** Every call the events produce, in order. */
function run(events: readonly LifecycleEvent[]): string[] {
  let state = INITIAL_LIFECYCLE;
  const calls: string[] = [];
  for (const e of events) {
    const step = stepLifecycle(state, e);
    state = step.state;
    calls.push(...step.calls);
  }
  return calls;
}

describe('stepLifecycle', () => {
  it('reports loading once', () => {
    expect(run([E.LoadingStarted, E.LoadingStarted, E.LoadingFinished, E.LoadingFinished, E.LoadingStarted])).toEqual([C.LoadingStart, C.LoadingStop]);
  });

  it('starts gameplay only after loading', () => {
    expect(run([E.LoadingStarted, E.PlayStarted, E.LoadingFinished])).toEqual([C.LoadingStart, C.LoadingStop, C.GameplayStart]);
  });

  it('pairs starts and stops across matches, pauses and results', () => {
    const calls = run([E.LoadingStarted, E.LoadingFinished, E.PlayStarted, E.PlayStopped, E.PlayStopped, E.PlayStarted, E.PlayStarted, E.PlayStopped]);
    expect(calls).toEqual([C.LoadingStart, C.LoadingStop, C.GameplayStart, C.GameplayStop, C.GameplayStart, C.GameplayStop]);
  });

  it('stops gameplay before an ad and sends nothing while it runs', () => {
    const calls = run([E.LoadingFinished, E.PlayStarted, E.AdRequested, E.PlayStopped, E.PlayStarted, E.AdEnded]);
    expect(calls).toEqual([C.LoadingStop, C.GameplayStart, C.GameplayStop, C.GameplayStart]);
  });

  it('sends no gameplay call for an ad shown from a menu', () => {
    expect(run([E.LoadingFinished, E.AdRequested, E.AdEnded])).toEqual([C.LoadingStop]);
  });
});
