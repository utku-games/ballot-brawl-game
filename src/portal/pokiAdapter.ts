/**
 * The thin PortalAdapter over the Poki HTML5 SDK v2 (window.PokiSDK), injected by the Poki build only.
 * It follows https://developers.poki.com/guide/sdk-html5: init, gameLoadingFinished, gameplayStart/Stop and
 * rewardedBreak (its promise resolves true when the video was shown) and commercialBreak (resolves when the break is
 * over, whether or not an ad showed); Poki has no loading-start or celebration event.
 * A missing script or a failed init leaves the adapter inert: events are dropped and every ad is unavailable.
 */
import { AdResult, type AdStartListener, type PortalAdapter } from './portalAdapter';

const INIT_FAILED_NOTE = 'Poki SDK unavailable';

/** The part of window.PokiSDK the game uses (documented minimum). */
interface PokiSdk {
  init(): Promise<void>;
  gameLoadingFinished(): void;
  gameplayStart(): void;
  gameplayStop(): void;
  rewardedBreak(beforeBreak?: () => void): Promise<boolean>;
  commercialBreak(beforeBreak?: () => void): Promise<void>;
}

/** The SDK object the injected script defines, or null when it did not load. */
function findSdk(): PokiSdk | null {
  return (window as unknown as { PokiSDK?: PokiSdk }).PokiSDK ?? null;
}

export class PokiAdapter implements PortalAdapter {
  private sdk: PokiSdk | null = null;

  async init(): Promise<void> {
    const sdk = findSdk();
    if (!sdk) return console.warn(INIT_FAILED_NOTE);
    try {
      await sdk.init();
    } catch (e: unknown) {
      /** Poki's guide: a failed init still lets the game load, and the SDK stays callable. */
      console.warn(INIT_FAILED_NOTE, e);
    }
    this.sdk = sdk;
  }

  /** Poki has no loading-start event; gameLoadingFinished marks the end of loading. */
  loadingStart(): void {}
  loadingStop(): void { this.call((s) => s.gameLoadingFinished()); }
  gameplayStart(): void { this.call((s) => s.gameplayStart()); }
  gameplayStop(): void { this.call((s) => s.gameplayStop()); }
  /** Poki's v2 SDK documents no celebration event. */
  happyTime(): void {}

  async requestRewardedAd(onStart: AdStartListener): Promise<AdResult> {
    if (!this.sdk) return AdResult.Unavailable;
    try {
      return (await this.sdk.rewardedBreak(onStart)) ? AdResult.Rewarded : AdResult.Unavailable;
    } catch {
      return AdResult.Unavailable;
    }
  }

  async requestBreak(onStart: AdStartListener): Promise<void> {
    if (!this.sdk) return;
    try {
      await this.sdk.commercialBreak(onStart);
    } catch (e: unknown) {
      console.warn(INIT_FAILED_NOTE, e);
    }
  }

  /** Poki has no mute setting of its own. */
  watchMute(): void {}

  /** Runs action on the SDK; an SDK error is logged and never reaches the game. */
  private call(action: (sdk: PokiSdk) => void): void {
    if (!this.sdk) return;
    try {
      action(this.sdk);
    } catch (e: unknown) {
      console.warn(INIT_FAILED_NOTE, e);
    }
  }
}
