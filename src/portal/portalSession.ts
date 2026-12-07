/**
 * Runs one page's portal integration: feeds the lifecycle reducer and makes the adapter calls it returns.
 * The page reports loading, and each frame whether a match is in play; Story asks it for a rewarded ad and the game
 * for a commercial break between matches, during which gameplay is reported stopped and the game is muted, and the
 * portal's own mute setting is honoured as well.
 * It holds no DOM or SDK code itself, so tests drive it with a fake adapter.
 */
import { AD_LIMITS, BROWSER_TIMERS, withAdTimeout, type AdLimits, type AdRequest, type AdTimers } from './adTimeout';
import { AdResult, type PortalAdapter } from './portalAdapter';
import { INITIAL_LIFECYCLE, LifecycleEvent, PortalCall, stepLifecycle, type LifecycleState } from './portalLifecycle';

/** Mutes or unmutes the game's audio for the portal (ads and the portal's mute setting). */
export type MuteSink = (muted: boolean) => void;

/** No commercial break within this long after any ad ended, so a rewarded ad is never followed straight by another. */
export const BREAK_GAP_MS = 60_000;

/** The clocks and limits ads run by: timers and limits bound each request, now and breakGapMs space the breaks. */
export interface AdPacing {
  readonly timers: AdTimers;
  readonly limits: AdLimits;
  /** Milliseconds on a steady clock. */
  readonly now: () => number;
  readonly breakGapMs: number;
}

/** The browser's pacing: its timers and clock, AD_LIMITS and BREAK_GAP_MS. */
export const BROWSER_PACING: AdPacing = { timers: BROWSER_TIMERS, limits: AD_LIMITS, now: () => performance.now(), breakGapMs: BREAK_GAP_MS };

export class PortalSession {
  private state: LifecycleState = INITIAL_LIFECYCLE;
  private adPlaying = false;
  private portalMuted = false;
  /** When the last ad ended (now() time), or null before any. */
  private lastAdEnded: number | null = null;

  /**
   * rewardedAds: whether this target shows ads at all (rewarded continues and commercial breaks); pacing bounds and
   * spaces them (BROWSER_PACING unless a test passes its own).
   */
  constructor(
    private readonly adapter: PortalAdapter,
    readonly rewardedAds: boolean,
    private readonly mute: MuteSink,
    private readonly pacing: AdPacing = BROWSER_PACING,
  ) {}

  /** Initialises the SDK and reports that loading began; resolves once the game may start. */
  async start(): Promise<void> {
    await this.adapter.init();
    this.adapter.watchMute((muted) => {
      this.portalMuted = muted;
      this.applyMute();
    });
    this.dispatch(LifecycleEvent.LoadingStarted);
  }

  /** The game finished loading. */
  loaded(): void {
    this.dispatch(LifecycleEvent.LoadingFinished);
  }

  /** Called every frame with whether a match is in play. */
  frame(inPlay: boolean): void {
    if (inPlay !== this.state.inPlay) this.dispatch(inPlay ? LifecycleEvent.PlayStarted : LifecycleEvent.PlayStopped);
  }

  /** A celebration-worthy achievement. */
  celebrate(): void {
    this.adapter.happyTime();
  }

  /**
   * Shows a rewarded ad with gameplay stopped and audio muted while it plays; Unavailable where the target has none
   * or when the ad does not start or finish in time (see adTimeout.ts).
   */
  async rewardedAd(): Promise<AdResult> {
    if (!this.rewardedAds || this.state.adActive) return AdResult.Unavailable;
    return this.runAd((started) => this.adapter.requestRewardedAd(started));
  }

  /**
   * Shows a commercial break before the next match, the same way; skipped where the target has no ads, while another
   * ad runs, and within BREAK_GAP_MS of the last ad. The portal may still decide to show nothing.
   */
  async commercialBreak(): Promise<void> {
    if (!this.rewardedAds || this.state.adActive) return;
    if (this.lastAdEnded !== null && this.pacing.now() - this.lastAdEnded < this.pacing.breakGapMs) return;
    await this.runAd(async (started) => {
      await this.adapter.requestBreak(started);
      return AdResult.Unavailable;
    });
  }

  /** Runs one ad request with gameplay reported stopped, audio muted while it plays, and the deadlines applied. */
  private async runAd(request: AdRequest): Promise<AdResult> {
    this.dispatch(LifecycleEvent.AdRequested);
    const onStart = (): void => {
      this.adPlaying = true;
      this.applyMute();
    };
    try {
      return await withAdTimeout(request, onStart, this.pacing.timers, this.pacing.limits);
    } finally {
      this.adPlaying = false;
      this.applyMute();
      this.lastAdEnded = this.pacing.now();
      this.dispatch(LifecycleEvent.AdEnded);
    }
  }

  private applyMute(): void {
    this.mute(this.adPlaying || this.portalMuted);
  }

  private dispatch(event: LifecycleEvent): void {
    const step = stepLifecycle(this.state, event);
    this.state = step.state;
    for (const call of step.calls) this.send(call);
  }

  private send(call: PortalCall): void {
    switch (call) {
      case PortalCall.LoadingStart: return this.adapter.loadingStart();
      case PortalCall.LoadingStop: return this.adapter.loadingStop();
      case PortalCall.GameplayStart: return this.adapter.gameplayStart();
      case PortalCall.GameplayStop: return this.adapter.gameplayStop();
    }
  }
}
