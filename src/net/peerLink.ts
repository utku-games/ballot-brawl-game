/**
 * The PeerJS adapter for online play: opening a room under its code that accepts any number of guest connections,
 * joining one, and a connection that sends and receives protocol messages over a reliable WebRTC data channel.
 * PeerJS is loaded on demand, so local play never downloads it, and it uses the signalling and ICE servers from the
 * build settings (net/netConfig.ts), which default to PeerJS's free public ones.
 * Failures, including a connection that never opens in time, become a LinkFailure the online screens explain; the host
 * also drops a guest's half-open connection whose data channel never opens.
 */
import type { DataConnection, Peer } from 'peerjs';
import { GameError } from '../core/errors';
import { ConnectDeadline, ConnectStage, failureOfPeerError, LinkFailure, type Scheduler } from './linkFailure';
import { loadNetConfig, type PeerSettings } from './netConfig';
import { parseMessage, type NetMessage } from './protocol';
import { peerIdFor } from './roomCode';

/** A room could not be opened or joined; failure says why. */
export class NetLinkError extends GameError {
  constructor(readonly failure: LinkFailure) {
    super(`Online link failed: ${failure}`);
  }
}

const SERIALIZATION_JSON = 'json';

const scheduleTimer: Scheduler = (run, delayMs) => {
  const timer = setTimeout(run, delayMs);
  return () => clearTimeout(timer);
};

let settings: PeerSettings | null = null;

/** The PeerJS options from the build settings, read once on first use (a bad setting warns and uses the defaults). */
function peerSettings(): PeerSettings {
  settings ??= loadNetConfig(import.meta.env, (message) => console.warn(message));
  return settings;
}

/** A registered peer, or NetLinkError when the signalling server refuses it or does not answer in time. */
async function createPeer(id: string | null): Promise<Peer> {
  const { Peer: PeerClass } = await import('peerjs');
  const options = peerSettings();
  const peer = id ? new PeerClass(id, options) : new PeerClass(options);
  return new Promise((resolve, reject) => {
    const fail = (failure: LinkFailure): void => {
      peer.destroy();
      reject(new NetLinkError(failure));
    };
    const deadline = new ConnectDeadline(ConnectStage.Signalling, scheduleTimer, fail);
    peer.once('open', () => {
      if (deadline.settle()) resolve(peer);
    });
    peer.once('error', (e) => {
      if (deadline.settle()) fail(failureOfPeerError(e.type));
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

  /** Calls onGuest with each guest's connection once it is open; one that does not open in time is closed. */
  onGuest(onGuest: (conn: PeerConnection) => void): void {
    this.peer.on('connection', (conn) => {
      const deadline = new ConnectDeadline(ConnectStage.Channel, scheduleTimer, () => conn.close());
      conn.on('open', () => {
        if (deadline.settle()) onGuest(new PeerConnection(this.peer, conn, false));
      });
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
  return openRoomAt(peerIdFor(code));
}

/** Opens a room under a PeerJS id (a room code's id or a quick-match slot's). */
export async function openRoomAt(peerId: string): Promise<HostedRoom> {
  return new HostedRoom(await createPeer(peerId));
}

/**
 * Joins the room under code; rejects with NetLinkError (RoomNotFound when nobody hosts it, Unreachable when the data
 * channel does not open in time, usually because a strict network blocks the route and no relay got through).
 */
export async function joinRoom(code: string): Promise<PeerConnection> {
  return joinRoomAt(peerIdFor(code));
}

/** Joins the room under a PeerJS id, failing as joinRoom does. */
export async function joinRoomAt(peerId: string): Promise<PeerConnection> {
  const peer = await createPeer(null);
  return new Promise((resolve, reject) => {
    const conn = peer.connect(peerId, { reliable: true, serialization: SERIALIZATION_JSON });
    const fail = (failure: LinkFailure): void => {
      peer.destroy();
      reject(new NetLinkError(failure));
    };
    const deadline = new ConnectDeadline(ConnectStage.Channel, scheduleTimer, fail);
    peer.once('error', (e) => {
      if (deadline.settle()) fail(failureOfPeerError(e.type));
    });
    conn.on('open', () => {
      if (deadline.settle()) resolve(new PeerConnection(peer, conn, true));
    });
  });
}
