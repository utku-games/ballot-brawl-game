/**
 * The PeerJS adapter for online play: opening a room under its code that accepts any number of guest connections,
 * joining one, and a connection that sends and receives protocol messages over a reliable WebRTC data channel.
 * PeerJS is loaded on demand, so local play never downloads it, and it uses PeerJS's free public signalling server.
 * Failures become a LinkFailure (code taken, room not found, network) that the online screens explain to the player.
 */
import type { DataConnection, Peer } from 'peerjs';
import { GameError } from '../core/errors';
import { parseMessage, type NetMessage } from './protocol';
import { peerIdFor } from './roomCode';

export enum LinkFailure {
  CodeTaken = 'code-taken',
  RoomNotFound = 'room-not-found',
  Network = 'network',
  Protocol = 'protocol',
  /** Nothing arrived for several seconds. */
  Silent = 'silent',
}

/** A room could not be opened or joined; failure says why. */
export class NetLinkError extends GameError {
  constructor(readonly failure: LinkFailure) {
    super(`Online link failed: ${failure}`);
  }
}

/** How long a join waits for the host before giving up. */
const JOIN_TIMEOUT_MS = 12_000;
const SERIALIZATION_JSON = 'json';
const UNAVAILABLE_ID = 'unavailable-id';
const PEER_UNAVAILABLE = 'peer-unavailable';

function failureOf(type: string): LinkFailure {
  if (type === UNAVAILABLE_ID) return LinkFailure.CodeTaken;
  if (type === PEER_UNAVAILABLE) return LinkFailure.RoomNotFound;
  return LinkFailure.Network;
}

async function createPeer(id: string | null): Promise<Peer> {
  const { Peer: PeerClass } = await import('peerjs');
  const peer = id ? new PeerClass(id) : new PeerClass();
  return new Promise((resolve, reject) => {
    peer.once('open', () => resolve(peer));
    peer.once('error', (e) => {
      peer.destroy();
      reject(new NetLinkError(failureOf(e.type)));
    });
  });
}

/**
 * One open connection to another page. A guest owns its peer, so ending the connection destroys it; the host shares
 * one peer between all its guests, so ending one guest's connection only closes that data channel.
 */
export class PeerConnection {
  private onMessageCb: (m: NetMessage) => void = () => undefined;
  private onCloseCb: (failure: LinkFailure | null) => void = () => undefined;
  private closed = false;

  constructor(private readonly peer: Peer, private readonly conn: DataConnection, private readonly ownsPeer: boolean) {
    conn.on('data', (data) => this.receive(data));
    conn.on('close', () => this.end(null));
    conn.on('error', () => this.end(LinkFailure.Network));
    if (ownsPeer) peer.on('error', () => this.end(LinkFailure.Network));
  }

  private receive(data: unknown): void {
    try {
      this.onMessageCb(parseMessage(data));
    } catch (e) {
      if (!(e instanceof GameError)) throw e;
      this.end(LinkFailure.Protocol);
    }
  }

  private end(failure: LinkFailure | null): void {
    if (this.closed) return;
    this.shut();
    this.onCloseCb(failure);
  }

  /** Releases the connection: the whole peer on a guest, only this data channel (after sending what is queued) on the host. */
  private shut(): void {
    this.closed = true;
    if (this.ownsPeer) this.peer.destroy();
    else this.conn.close({ flush: true });
  }

  onMessage(cb: (m: NetMessage) => void): void {
    this.onMessageCb = cb;
  }

  /** Called once when the link ends: null when the other side left, otherwise why it failed. */
  onClose(cb: (failure: LinkFailure | null) => void): void {
    this.onCloseCb = cb;
  }

  send(m: Readonly<NetMessage>): void {
    if (!this.closed && this.conn.open) this.conn.send(m);
  }

  close(): void {
    if (!this.closed) this.shut();
  }
}

/** A hosted room: it hands every guest connection to the caller, which seats it or turns it away. */
export class HostedRoom {
  constructor(private readonly peer: Peer) {}

  /** Calls onGuest with each guest's connection once it is open. */
  onGuest(onGuest: (conn: PeerConnection) => void): void {
    this.peer.on('connection', (conn) => {
      conn.on('open', () => onGuest(new PeerConnection(this.peer, conn, false)));
    });
  }

  /** Calls onFailure when the room's own peer fails (the signalling server or the network). */
  onFailure(onFailure: (failure: LinkFailure) => void): void {
    this.peer.on('error', () => onFailure(LinkFailure.Network));
  }

  close(): void {
    this.peer.destroy();
  }
}

/** Opens a room under code; rejects with NetLinkError (CodeTaken when someone already holds it). */
export async function openRoom(code: string): Promise<HostedRoom> {
  return new HostedRoom(await createPeer(peerIdFor(code)));
}

/** Joins the room under code; rejects with NetLinkError (RoomNotFound when nobody hosts it). */
export async function joinRoom(code: string): Promise<PeerConnection> {
  const peer = await createPeer(null);
  return new Promise((resolve, reject) => {
    const conn = peer.connect(peerIdFor(code), { reliable: true, serialization: SERIALIZATION_JSON });
    const timer = setTimeout(() => fail(LinkFailure.RoomNotFound), JOIN_TIMEOUT_MS);
    function fail(failure: LinkFailure): void {
      clearTimeout(timer);
      peer.destroy();
      reject(new NetLinkError(failure));
    }
    peer.once('error', (e) => fail(failureOf(e.type)));
    conn.on('open', () => {
      clearTimeout(timer);
      resolve(new PeerConnection(peer, conn, true));
    });
  });
}
