/**
 * Tests for the player-facing link failure sentences shown on the online screens.
 * Every failure has a non-empty sentence, and the timeout failure names strict networks with a way out.
 * The lookup is pure, so the tests read the text directly.
 */
import { describe, expect, it } from 'vitest';
import { LinkFailure } from '../net/linkFailure';
import { failureText } from './linkFailureText';

describe('failureText', () => {
  it('explains every failure', () => {
    for (const failure of Object.values(LinkFailure)) expect(failureText(failure).length).toBeGreaterThan(0);
  });

  it('mentions strict networks when a connection never opened', () => {
    const text = failureText(LinkFailure.Unreachable);
    expect(text).toMatch(/strict/i);
    expect(text).toMatch(/network/i);
    expect(text).toMatch(/hotspot/i);
  });

  it('keeps the room-not-found text about the code', () => {
    expect(failureText(LinkFailure.RoomNotFound)).toMatch(/code/);
  });
});

describe('offline text', () => {
  it('says online play needs a connection and the other modes still work', () => {
    const text = failureText(LinkFailure.Offline);
    expect(text).toMatch(/offline/i);
    expect(text).toMatch(/needs an internet connection/i);
    expect(text).toMatch(/other mode/i);
  });
});
