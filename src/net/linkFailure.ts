/**
 * Why an online link failed, and how PeerJS error types and connect timeouts map onto those reasons.
 * Each connection attempt has a stage (reaching the signalling server, then opening the data channel) with its own
 * time limit, and a stage that never finishes becomes LinkFailure.Unreachable, the strict-network case.
 * The module is pure: the adapter passes in PeerJS error type strings and a timer scheduler.
 */

export enum LinkFailure {
  CodeTaken = 'code-taken',
  RoomNotFound = 'room-not-found',
  Network = 'network',
  Protocol = 'protocol',
  /** Nothing arrived for several seconds. */
  Silent = 'silent',
  /** No direct or relayed route opened in time, typically a strict office or mobile network. */
  Unreachable = 'unreachable',
  /** The device has no connection at all, so online play cannot start or go on. */
  Offline = 'offline',
}

/** The step of a connection attempt that a deadline guards. */
export enum ConnectStage {
  /** Registering with the signalling server (the peer's open event). */
  Signalling = 'signalling',
  /** Opening the data channel to the other player (the connection's open event). */
  Channel = 'channel',
}

/** How long each stage may take before the attempt is given up. */
export const CONNECT_TIMEOUT_MS: Readonly<Record<ConnectStage, number>> = {
  [ConnectStage.Signalling]: 10_000,
  [ConnectStage.Channel]: 12_000,
};

/** PeerJS error types with their own failure; every other type counts as LinkFailure.Network. */
const PEER_ERROR_FAILURE: Readonly<Record<string, LinkFailure>> = {
  'unavailable-id': LinkFailure.CodeTaken,
  'peer-unavailable': LinkFailure.RoomNotFound,
  webrtc: LinkFailure.Unreachable,
};

/** Maps a PeerJS error type to the failure the online screens explain. */
export function failureOfPeerError(type: string): LinkFailure {
  return Object.hasOwn(PEER_ERROR_FAILURE, type) ? PEER_ERROR_FAILURE[type] : LinkFailure.Network;
}

/**
 * The failure for a stage that ran out of time. A signalling server or data channel that never answers (rather than
 * refusing) is what firewalls and symmetric NATs cause, so both stages report Unreachable.
 */
const TIMEOUT_FAILURE: Readonly<Record<ConnectStage, LinkFailure>> = {
  [ConnectStage.Signalling]: LinkFailure.Unreachable,
  [ConnectStage.Channel]: LinkFailure.Unreachable,
};

/** The failure reported when a stage runs out of time. */
export function timeoutFailure(stage: ConnectStage): LinkFailure {
  return TIMEOUT_FAILURE[stage];
}

/**
 * The failure to explain given whether the device is online: offline, every failure is reported as Offline, since a
 * missing connection explains a refused code, a timeout or a silent opponent alike; online, failure is kept.
 */
export function failureForConnectivity(failure: LinkFailure, online: boolean): LinkFailure {
  return online ? failure : LinkFailure.Offline;
}

/** Runs a callback after a delay and returns a function that cancels it. */
export type Scheduler = (run: () => void, delayMs: number) => () => void;

/**
 * The time limit on one stage of a connection attempt: unless settled first, it calls onExpire once with the
 * stage's timeout failure. Settling after expiry reports false, so a late open can be closed instead of used.
 */
export class ConnectDeadline {
  private cancel: () => void;
  private done = false;

  constructor(stage: ConnectStage, schedule: Scheduler, onExpire: (failure: LinkFailure) => void) {
    this.cancel = schedule(() => {
      if (this.done) return;
      this.done = true;
      onExpire(timeoutFailure(stage));
    }, CONNECT_TIMEOUT_MS[stage]);
  }

  /** Ends the deadline because the stage finished or failed; false when it had already expired or settled. */
  settle(): boolean {
    if (this.done) return false;
    this.done = true;
    this.cancel();
    return true;
  }
}
