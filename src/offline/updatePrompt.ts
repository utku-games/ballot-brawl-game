/**
 * The "update available" prompt as a pure state machine: when a new version is waiting, the player is offered a
 * reload, and the offer is held back while a match (or replay or Training session) runs, so a reload never interrupts one.
 * Reload starts only from the player's choice on a visible prompt; Later hides it until another version is found.
 * The flow that draws the prompt and talks to the service worker feeds it events and reads the results.
 */

/** Where the update stands. */
export enum UpdatePhase {
  /** No new version is waiting. */
  None = 'none',
  /** A new version is waiting for the player's choice. */
  Ready = 'ready',
  /** The player chose Later for the waiting version. */
  Dismissed = 'dismissed',
  /** The player chose Reload: the page switches to the new version and reloads. */
  Reloading = 'reloading',
}

/** What the prompt reacts to. */
export enum UpdateEvent {
  /** A new version finished installing and waits. */
  Found = 'found',
  MatchStarted = 'match-started',
  MatchEnded = 'match-ended',
  Accept = 'accept',
  Dismiss = 'dismiss',
}

export interface UpdateState {
  readonly phase: UpdatePhase;
  /** True while a match session runs, paused or not. */
  readonly inMatch: boolean;
}

/** The state at page load: no update waiting and no match running. */
export const INITIAL_UPDATE_STATE: Readonly<UpdateState> = Object.freeze({ phase: UpdatePhase.None, inMatch: false });

/** True when the prompt is on screen: a version is waiting and no match runs. */
export function promptVisible(state: Readonly<UpdateState>): boolean {
  return state.phase === UpdatePhase.Ready && !state.inMatch;
}

/** The phase after the player's choice; a choice on a hidden prompt changes nothing. */
function choose(state: Readonly<UpdateState>, choice: UpdatePhase): Readonly<UpdateState> {
  return promptVisible(state) ? { ...state, phase: choice } : state;
}

/** The state after event. */
export function stepUpdate(state: Readonly<UpdateState>, event: UpdateEvent): Readonly<UpdateState> {
  switch (event) {
    case UpdateEvent.Found:
      return state.phase === UpdatePhase.Reloading ? state : { ...state, phase: UpdatePhase.Ready };
    case UpdateEvent.MatchStarted:
      return { ...state, inMatch: true };
    case UpdateEvent.MatchEnded:
      return { ...state, inMatch: false };
    case UpdateEvent.Accept:
      return choose(state, UpdatePhase.Reloading);
    case UpdateEvent.Dismiss:
      return choose(state, UpdatePhase.Dismissed);
  }
}

/** True when the page should switch to the waiting version and reload now. */
export function shouldReload(state: Readonly<UpdateState>): boolean {
  return state.phase === UpdatePhase.Reloading && !state.inMatch;
}
