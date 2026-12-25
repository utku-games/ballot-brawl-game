/**
 * Keeps a phone's screen awake while a match runs, through the Screen Wake Lock API where the browser has it.
 * want(true) asks for the lock once and again after the browser drops it (the page was hidden); want(false) lets it go.
 * Browsers without the API, or that refuse, simply keep their normal screen timeout; nothing here throws.
 */

/** The part of the Wake Lock API this module uses. */
interface Sentinel {
  released: boolean;
  release(): Promise<void>;
}
interface WakeLockApi {
  request(type: 'screen'): Promise<Sentinel>;
}

const SCREEN = 'screen';

export class ScreenWakeLock {
  private sentinel: Sentinel | null = null;
  private pending = false;

  constructor(private readonly api: WakeLockApi | null) {}

  /** Holds the lock while on is true (and the page is visible), releases it otherwise. */
  want(on: boolean, visible: boolean): void {
    if (!on) {
      void this.sentinel?.release().catch(() => undefined);
      this.sentinel = null;
      return;
    }
    if (!this.api || !visible || this.pending || (this.sentinel && !this.sentinel.released)) return;
    this.pending = true;
    this.api.request(SCREEN).then((s) => { this.sentinel = s; }, () => undefined).finally(() => { this.pending = false; });
  }
}

/** The browser's wake lock, or null where it has none. */
export function browserWakeLock(): WakeLockApi | null {
  const nav = navigator as Navigator & { wakeLock?: WakeLockApi };
  return nav.wakeLock ?? null;
}
