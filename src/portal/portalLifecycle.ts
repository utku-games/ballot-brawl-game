/**
 * Decides which portal SDK events to send as the game loads, plays, pauses, shows results and shows a rewarded ad.
 * The game reports facts (loading began or ended, whether a match is in play each frame, an ad was requested or ended)
 * and the reducer answers with the calls to make, so starts and stops always alternate and never repeat.
 * Gameplay counts only after loading and never while an ad runs; the module is pure and has no imports.
 */

/** A call the portal adapter must make. */
export const PortalCall = {
  LoadingStart: 'loadingStart',
  LoadingStop: 'loadingStop',
  GameplayStart: 'gameplayStart',
  GameplayStop: 'gameplayStop',
} as const;

export type PortalCall = (typeof PortalCall)[keyof typeof PortalCall];

/** What the game reports. */
export const LifecycleEvent = {
  LoadingStarted: 'loadingStarted',
  LoadingFinished: 'loadingFinished',
  /** A match is in play: a session runs and no pause, result or other menu covers it. */
  PlayStarted: 'playStarted',
  /** The match is no longer in play (paused, over, quit). */
  PlayStopped: 'playStopped',
  AdRequested: 'adRequested',
  AdEnded: 'adEnded',
} as const;

export type LifecycleEvent = (typeof LifecycleEvent)[keyof typeof LifecycleEvent];

export interface LifecycleState {
  /** LoadingStart was sent and LoadingStop not yet. */
  readonly loading: boolean;
  /** LoadingStop was sent; gameplay may be reported. */
  readonly loaded: boolean;
  /** The game says a match is in play. */
  readonly inPlay: boolean;
  /** A rewarded ad was requested and has not ended. */
  readonly adActive: boolean;
  /** What the portal was last told: true after GameplayStart, false after GameplayStop or before any. */
  readonly reportedPlaying: boolean;
}

export const INITIAL_LIFECYCLE: LifecycleState = {
  loading: false, loaded: false, inPlay: false, adActive: false, reportedPlaying: false,
};

/** The next state and the calls to make, in order. */
export interface LifecycleStep {
  readonly state: LifecycleState;
  readonly calls: readonly PortalCall[];
}

/** The facts after event, before gameplay is reconciled. */
function apply(state: LifecycleState, event: LifecycleEvent): { state: LifecycleState; calls: PortalCall[] } {
  switch (event) {
    case LifecycleEvent.LoadingStarted:
      if (state.loading || state.loaded) return { state, calls: [] };
      return { state: { ...state, loading: true }, calls: [PortalCall.LoadingStart] };
    case LifecycleEvent.LoadingFinished:
      if (state.loaded) return { state, calls: [] };
      return { state: { ...state, loading: false, loaded: true }, calls: [PortalCall.LoadingStop] };
    case LifecycleEvent.PlayStarted: return { state: { ...state, inPlay: true }, calls: [] };
    case LifecycleEvent.PlayStopped: return { state: { ...state, inPlay: false }, calls: [] };
    case LifecycleEvent.AdRequested: return { state: { ...state, adActive: true }, calls: [] };
    case LifecycleEvent.AdEnded: return { state: { ...state, adActive: false }, calls: [] };
  }
}

/** Applies event and sends GameplayStart or GameplayStop when what the portal knows no longer matches the game. */
export function stepLifecycle(state: Readonly<LifecycleState>, event: LifecycleEvent): LifecycleStep {
  const next = apply(state, event);
  const playing = next.state.loaded && next.state.inPlay && !next.state.adActive;
  if (playing === next.state.reportedPlaying) return next;
  const call = playing ? PortalCall.GameplayStart : PortalCall.GameplayStop;
  return { state: { ...next.state, reportedPlaying: playing }, calls: [...next.calls, call] };
}
