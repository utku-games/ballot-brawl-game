/**
 * The thin PortalAdapter over the CrazyGames HTML5 SDK v3 (window.CrazyGames.SDK), injected by the CrazyGames build only.
 * It follows https://docs.crazygames.com/sdk/game/ (loadingStart/Stop, gameplayStart/Stop, happytime, the muteAudio
 * setting) and https://docs.crazygames.com/sdk/video-ads/ (requestAd 'rewarded' or 'midgame' with adStarted, adFinished,
 * adError).
 * A missing script or a failed init leaves the adapter inert: events are dropped and every ad is unavailable.
 */
import { AdResult, type AdStartListener, type PortalAdapter, type PortalMuteListener } from './portalAdapter';

/** The ad type of a rewarded video in requestAd. */
const REWARDED_AD = 'rewarded';
/** The ad type of a break between matches. */
const MIDGAME_AD = 'midgame';
const INIT_FAILED_NOTE = 'CrazyGames SDK unavailable';

/** The part of the CrazyGames settings object the game reads. */
interface CrazySettings {
  readonly muteAudio?: boolean;
}

/** The part of window.CrazyGames.SDK the game uses (documented minimum). */
interface CrazySdk {
  init(): Promise<void>;
  game: {
    loadingStart(): void;
    loadingStop(): void;
    gameplayStart(): void;
    gameplayStop(): void;
    happytime(): void;
    readonly settings?: CrazySettings;
    addSettingsChangeListener?(listener: (settings: CrazySettings) => void): void;
  };
  ad: {
    requestAd(type: string, callbacks: { adStarted: () => void; adFinished: () => void; adError: (error: unknown) => void }): void;
  };
}

/** The SDK object the injected script defines, or null when it did not load (ad blocker, offline, wrong build). */
function findSdk(): CrazySdk | null {
  const holder = (window as unknown as { CrazyGames?: { SDK?: CrazySdk } }).CrazyGames;
  return holder?.SDK ?? null;
}

export class CrazyGamesAdapter implements PortalAdapter {
  private sdk: CrazySdk | null = null;

  async init(): Promise<void> {
    const sdk = findSdk();
    if (!sdk) return console.warn(INIT_FAILED_NOTE);
    try {
      await sdk.init();
      this.sdk = sdk;
    } catch (e: unknown) {
      console.warn(INIT_FAILED_NOTE, e);
    }
  }

  loadingStart(): void { this.call((s) => s.game.loadingStart()); }
  loadingStop(): void { this.call((s) => s.game.loadingStop()); }
  gameplayStart(): void { this.call((s) => s.game.gameplayStart()); }
  gameplayStop(): void { this.call((s) => s.game.gameplayStop()); }
  happyTime(): void { this.call((s) => s.game.happytime()); }

  requestRewardedAd(onStart: AdStartListener): Promise<AdResult> {
    return this.requestAd(REWARDED_AD, onStart);
  }

  async requestBreak(onStart: AdStartListener): Promise<void> {
    await this.requestAd(MIDGAME_AD, onStart);
  }

  /** Requests an ad of type; Rewarded when it finished, Unavailable on any error or without the SDK. */
  private requestAd(type: string, onStart: AdStartListener): Promise<AdResult> {
    const sdk = this.sdk;
    if (!sdk) return Promise.resolve(AdResult.Unavailable);
    return new Promise((resolve) => {
      try {
        sdk.ad.requestAd(type, {
          adStarted: onStart,
          adFinished: () => resolve(AdResult.Rewarded),
          adError: () => resolve(AdResult.Unavailable),
        });
      } catch {
        resolve(AdResult.Unavailable);
      }
    });
  }

  watchMute(listener: PortalMuteListener): void {
    this.call((s) => {
      listener(s.game.settings?.muteAudio === true);
      s.game.addSettingsChangeListener?.((settings) => listener(settings.muteAudio === true));
    });
  }

  /** Runs action on the initialised SDK; an SDK error is logged and never reaches the game. */
  private call(action: (sdk: CrazySdk) => void): void {
    if (!this.sdk) return;
    try {
      action(this.sdk);
    } catch (e: unknown) {
      console.warn(INIT_FAILED_NOTE, e);
    }
  }
}
