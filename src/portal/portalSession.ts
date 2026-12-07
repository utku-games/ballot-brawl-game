/**
 * Runs one page's portal integration: feeds the lifecycle reducer and makes the adapter calls it returns.
 * The page reports loading, and each frame whether a match is in play; Story asks it for a rewarded ad, during which
 * gameplay is reported stopped and the game is muted, and the portal's own mute setting is honoured as well.
 * It holds no DOM or SDK code itself, so tests drive it with a fake adapter.
 */
import { AD_LIMITS, BROWSER_TIMERS, withAdTimeout, type AdLimits, type AdTimers } from './adTimeout';
import { AdResult, type PortalAdapter } from './portalAdapter';
import { INITIAL_LIFECYCLE, LifecycleEvent, PortalCall, stepLifecycle, type LifecycleState } from './portalLifecycle';

/** Mutes or unmutes the game's audio for the portal (ads and the portal's mute setting). */
export type MuteSink = (muted: boolean) => void;

export class PortalSession {
  private state: LifecycleState = INITIAL_LIFECYCLE;
  private adPlaying = false;
  private portalMuted = false;

  /**
   * rewardedAds: whether this target offers rewarded ads at all; timers and limits bound every ad request (the
   * browser's timers and AD_LIMITS unless a test passes its own).
   */
  constructor(
    private readonly adapter: PortalAdapter,
    readonly rewardedAds: boolean,
    private readonly mute: MuteSink,
    private readonly timers: AdTimers = BROWSER_TIMERS,
    private readonly limits: AdLimits = AD_LIMITS,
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
    this.dispatch(LifecycleEvent.AdRequested);
    const onStart = (): void => {
      this.adPlaying = true;
      this.applyMute();
    };
    try {
      return await withAdTimeout((started) => this.adapter.requestRewardedAd(started), onStart, this.timers, this.limits);
    } finally {
      this.adPlaying = false;
      this.applyMute();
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
