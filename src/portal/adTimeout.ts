/**
 * Bounds a rewarded ad request in time, so a portal SDK that never calls back cannot leave the game on its ad screen.
 * The request must start within AD_START_TIMEOUT_MS and, once started, finish within AD_PLAY_TIMEOUT_MS; a missed
 * deadline ends it as AdResult.Unavailable (no reward, no penalty) and any later callback is ignored.
 * Timers are injected, so the module is pure and tests drive it with fake timers.
 */
import { AdResult, type AdStartListener } from './portalAdapter';

/** How long an ad may take to start after it was requested. */
export const AD_START_TIMEOUT_MS = 10_000;
/** How long a started ad may run before the game gives up on it (rewarded videos run about 30 seconds). */
export const AD_PLAY_TIMEOUT_MS = 90_000;

/** The timer functions the timeout uses (the browser's setTimeout and clearTimeout in the game). */
export interface AdTimers {
  set(callback: () => void, ms: number): unknown;
  clear(handle: unknown): void;
}

/** The two deadlines, in milliseconds. */
export interface AdLimits {
  readonly startMs: number;
  readonly playMs: number;
}

/** The deadlines the game uses. */
export const AD_LIMITS: AdLimits = { startMs: AD_START_TIMEOUT_MS, playMs: AD_PLAY_TIMEOUT_MS };

/** The browser's timers. */
export const BROWSER_TIMERS: AdTimers = {
  set: (callback, ms) => setTimeout(callback, ms),
  clear: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

/** A rewarded ad request: it calls onStart when the ad starts and resolves with the result. */
export type AdRequest = (onStart: AdStartListener) => Promise<AdResult>;

/**
 * Runs request with the start and play deadlines; onStart is passed through unless the request already timed out.
 * Resolves with the request's result, or Unavailable when it rejects or misses a deadline.
 */
export function withAdTimeout(request: AdRequest, onStart: AdStartListener, timers: AdTimers, limits: AdLimits): Promise<AdResult> {
  return new Promise((resolve) => {
    let settled = false;
    let timer: unknown = null;
    const finish = (result: AdResult): void => {
      if (settled) return;
      settled = true;
      if (timer !== null) timers.clear(timer);
      resolve(result);
    };
    const arm = (ms: number): void => {
      if (timer !== null) timers.clear(timer);
      timer = timers.set(() => finish(AdResult.Unavailable), ms);
    };
    arm(limits.startMs);
    const started = (): void => {
      if (settled) return;
      arm(limits.playMs);
      onStart();
    };
    let pending: Promise<AdResult>;
    try {
      pending = request(started);
    } catch {
      finish(AdResult.Unavailable);
      return;
    }
    pending.then(finish, () => finish(AdResult.Unavailable));
  });
}
