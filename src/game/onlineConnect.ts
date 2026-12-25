/**
 * The connection attempts of the online flow, as plain async calls that resolve to a link or to the LinkFailure that stopped it.
 * They open a room under a fresh code (retrying while codes are taken), open a room under a fixed PeerJS id (a
 * quick-match slot) or join a room by its PeerJS id.
 * Only NetLinkError becomes a failure value; any other error is a bug and is thrown on.
 */
import type { Rng } from '@utku/engine';
import { LinkFailure } from '../net/linkFailure';
import { HostedRoom, joinRoomAt, NetLinkError, openRoomAt, type PeerConnection } from '../net/peerLink';
import { makeRoomCode, peerIdFor } from '../net/roomCode';

/** Attempts at a fresh room code when the first one is already taken. */
export const HOST_ATTEMPTS = 3;

/** A room opened under a fresh code. */
export interface OpenedRoom {
  room: HostedRoom;
  code: string;
}

async function attempt<T>(open: () => Promise<T>): Promise<T | LinkFailure> {
  try {
    return await open();
  } catch (e) {
    if (!(e instanceof NetLinkError)) throw e;
    return e.failure;
  }
}

/** True when an attempt's result is a failure rather than a link. */
export function isFailure<T>(result: T | LinkFailure): result is LinkFailure {
  return typeof result === 'string';
}

/** Opens a room under a fresh code, trying up to HOST_ATTEMPTS codes while they are taken. */
export async function openFreshRoom(rng: Rng): Promise<OpenedRoom | LinkFailure> {
  for (let i = 0; i < HOST_ATTEMPTS; i += 1) {
    const code = makeRoomCode(rng);
    const result = await attempt(() => openRoomAt(peerIdFor(code)));
    if (!isFailure(result)) return { room: result, code };
    if (result !== LinkFailure.CodeTaken) return result;
  }
  return LinkFailure.CodeTaken;
}

/** Opens a room under a fixed PeerJS id. */
export function openRoomById(peerId: string): Promise<HostedRoom | LinkFailure> {
  return attempt(() => openRoomAt(peerId));
}

/** Joins the room under a PeerJS id. */
export function joinRoomById(peerId: string): Promise<PeerConnection | LinkFailure> {
  return attempt(() => joinRoomAt(peerId));
}
