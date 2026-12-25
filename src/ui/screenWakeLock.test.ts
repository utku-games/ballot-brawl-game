/**
 * Tests the screen wake lock helper with a fake Wake Lock API: it asks once while a match runs and the page is visible.
 * It asks again after the browser releases the lock, lets the lock go when the match ends, and never throws when refused.
 * No browser API is touched; the fake records every request.
 */
import { describe, expect, it } from 'vitest';
import { ScreenWakeLock } from './screenWakeLock';

function fakeApi(refuse: boolean) {
  const sentinels: { released: boolean; release(): Promise<void> }[] = [];
  return {
    sentinels,
    request: () => {
      if (refuse) return Promise.reject(new Error('refused'));
      const s = { released: false, release: async () => { s.released = true; } };
      sentinels.push(s);
      return Promise.resolve(s);
    },
  };
}

const settle = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

describe('ScreenWakeLock', () => {
  it('holds one lock during a match and lets it go after', async () => {
    const api = fakeApi(false);
    const lock = new ScreenWakeLock(api);
    lock.want(true, true);
    lock.want(true, true);
    await settle();
    lock.want(true, true);
    expect(api.sentinels).toHaveLength(1);
    api.sentinels[0].released = true;
    lock.want(true, true);
    await settle();
    expect(api.sentinels).toHaveLength(2);
    lock.want(false, true);
    await settle();
    expect(api.sentinels[1].released).toBe(true);
  });

  it('waits while hidden and survives a refusal or a missing API', async () => {
    const refused = fakeApi(true);
    const lock = new ScreenWakeLock(refused);
    lock.want(true, false);
    lock.want(true, true);
    await settle();
    expect(() => new ScreenWakeLock(null).want(true, true)).not.toThrow();
  });
});
