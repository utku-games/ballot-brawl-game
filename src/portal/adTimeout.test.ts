/**
 * Tests for the rewarded ad deadlines with fake timers: an ad that never starts or never finishes ends as Unavailable,
 * an ad that finishes in time keeps its result, and callbacks after a timeout change nothing.
 * Rejections and synchronous throws from the request also end as Unavailable, and no timer is left running.
 * The limits are small test values; the game's own limits are checked to be 10 and 90 seconds.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AD_LIMITS, AD_PLAY_TIMEOUT_MS, AD_START_TIMEOUT_MS, BROWSER_TIMERS, withAdTimeout, type AdRequest } from './adTimeout';
import { AdResult } from './portalAdapter';

const LIMITS = { startMs: 100, playMs: 1000 };

/** A request the test controls: start() fires the ad's onStart, end(result) resolves it. */
function controlled(): { request: AdRequest; start: () => void; end: (r: AdResult) => void } {
  let onStart: () => void = () => undefined;
  let resolveAd: (r: AdResult) => void = () => undefined;
  const request: AdRequest = (started) => {
    onStart = started;
    return new Promise((r) => { resolveAd = r; });
  };
  return { request, start: () => onStart(), end: (r) => resolveAd(r) };
}

/** Collects the promise's result once it settles (null until then). */
function track(p: Promise<AdResult>): { value: AdResult | null } {
  const box: { value: AdResult | null } = { value: null };
  void p.then((v) => { box.value = v; });
  return box;
}

describe('withAdTimeout', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('uses 10 and 90 second limits in the game', () => {
    expect(AD_START_TIMEOUT_MS).toBe(10_000);
    expect(AD_PLAY_TIMEOUT_MS).toBe(90_000);
    expect(AD_LIMITS).toEqual({ startMs: AD_START_TIMEOUT_MS, playMs: AD_PLAY_TIMEOUT_MS });
  });

  it('gives up on an ad that never starts', async () => {
    const ad = controlled();
    const onStart = vi.fn();
    const out = track(withAdTimeout(ad.request, onStart, BROWSER_TIMERS, LIMITS));
    await vi.advanceTimersByTimeAsync(LIMITS.startMs - 1);
    expect(out.value).toBeNull();
    await vi.advanceTimersByTimeAsync(1);
    expect(out.value).toBe(AdResult.Unavailable);
    ad.start();
    ad.end(AdResult.Rewarded);
    await vi.runAllTimersAsync();
    expect(out.value).toBe(AdResult.Unavailable);
    expect(onStart).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('gives up on a started ad that never finishes, counting from the start', async () => {
    const ad = controlled();
    const onStart = vi.fn();
    const out = track(withAdTimeout(ad.request, onStart, BROWSER_TIMERS, LIMITS));
    await vi.advanceTimersByTimeAsync(LIMITS.startMs - 1);
    ad.start();
    expect(onStart).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(LIMITS.playMs - 1);
    expect(out.value).toBeNull();
    await vi.advanceTimersByTimeAsync(1);
    expect(out.value).toBe(AdResult.Unavailable);
    ad.end(AdResult.Rewarded);
    await vi.runAllTimersAsync();
    expect(out.value).toBe(AdResult.Unavailable);
  });

  it('keeps the result of an ad that finishes in time and clears its timer', async () => {
    const ad = controlled();
    const out = track(withAdTimeout(ad.request, () => undefined, BROWSER_TIMERS, LIMITS));
    ad.start();
    await vi.advanceTimersByTimeAsync(LIMITS.playMs - 1);
    ad.end(AdResult.Rewarded);
    await vi.advanceTimersByTimeAsync(0);
    expect(out.value).toBe(AdResult.Rewarded);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('ends as Unavailable when the request rejects or throws', async () => {
    const rejected = withAdTimeout(() => Promise.reject(new TypeError('sdk')), () => undefined, BROWSER_TIMERS, LIMITS);
    const thrown = withAdTimeout(() => { throw new TypeError('sdk'); }, () => undefined, BROWSER_TIMERS, LIMITS);
    await expect(rejected).resolves.toBe(AdResult.Unavailable);
    await expect(thrown).resolves.toBe(AdResult.Unavailable);
    expect(vi.getTimerCount()).toBe(0);
  });
});
