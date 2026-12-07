/**
 * The interface between the game and a web game portal's SDK: loading and gameplay events, a celebration, a rewarded
 * ad and a commercial break (the ad between matches).
 * Every SDK is wrapped in a thin adapter with this shape; the direct web site and itch.io use NO_PORTAL, which does
 * nothing and never has an ad, so game code calls the same methods on every target.
 * An adapter never throws to the game: a missing or failing SDK turns into no-ops and AdResult.Unavailable.
 */

/** How a rewarded ad request ended. */
export enum AdResult {
  /** The ad played to the end: give the reward. */
  Rewarded = 'rewarded',
  /** No ad was shown or it did not finish (no fill, ad blocker, cooldown, error, no SDK): no reward, no penalty. */
  Unavailable = 'unavailable',
}

/** Called by an adapter when the ad actually starts, so the game can mute and hold input. */
export type AdStartListener = () => void;

/** Called with true when the portal asks the game to stay silent (CrazyGames' muteAudio setting), false when it lifts it. */
export type PortalMuteListener = (muted: boolean) => void;

export interface PortalAdapter {
  /** Initialises the SDK; resolves (never rejects) once the game may continue, whether or not the SDK works. */
  init(): Promise<void>;
  /** The game started loading its assets. */
  loadingStart(): void;
  /** The game finished loading and is ready to play. */
  loadingStop(): void;
  /** The player is now playing (a match runs and no menu covers it). */
  gameplayStart(): void;
  /** The player stopped playing (pause, results, menus). */
  gameplayStop(): void;
  /** A special achievement worth a portal celebration (a won Story run). */
  happyTime(): void;
  /** Shows a rewarded ad; onStart runs when it starts; resolves with whether the reward is earned. */
  requestRewardedAd(onStart: AdStartListener): Promise<AdResult>;
  /**
   * Shows a commercial break (Poki's commercialBreak, CrazyGames' midgame ad); onStart runs when an ad actually starts.
   * Resolves (never rejects) once the game may continue, whether an ad played or not.
   */
  requestBreak(onStart: AdStartListener): Promise<void>;
  /** Registers the listener for the portal's own mute setting (called at once with the current value where known). */
  watchMute(listener: PortalMuteListener): void;
}

const resolved = (): Promise<void> => Promise.resolve();
const noop = (): void => undefined;

/** The adapter for targets without a portal SDK: every event is ignored and no ad is ever available. */
export const NO_PORTAL: PortalAdapter = {
  init: resolved,
  loadingStart: noop,
  loadingStop: noop,
  gameplayStart: noop,
  gameplayStop: noop,
  happyTime: noop,
  requestRewardedAd: () => Promise.resolve(AdResult.Unavailable),
  requestBreak: resolved,
  watchMute: noop,
};
