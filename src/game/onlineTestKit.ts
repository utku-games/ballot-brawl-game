/**
 * A test harness for the online flow: in-memory connections between one host page and its guest pages.
 * Messages queue in each end's outbox until settle delivers them both ways, and a fake shell records every screen and match.
 * Helpers build a 2v2 room with everyone picked, start it, and read each page's match plan, net and roster.
 */
import { vi } from 'vitest';
import type { PeerConnection } from '../net/peerLink';
import { OnlineMode, type NetMessage } from '../net/protocol';
import { NetRole } from './matchNet';
import type { MatchPlan } from './matchPlan';
import { OnlineFlow, type OnlineShell } from './onlineFlow';
import type { OnlineMatchNet } from './onlineMatchNet';
import type { RoomState } from './onlineRoom';

const FIXED_RANDOM = 0.5;
/** The PeerJS id a guest page joined, as the real join sets it. */
export const TEST_PEER_ID = 'ballot-brawl-room-TEST1';
export const PICKS = ['goat', 'pig', 'bull', 'beyonce', 'lady-gaga'];

/** One end of an in-memory connection: what it sent and not yet delivered, and its message handler. */
export interface End {
  conn: PeerConnection;
  outbox: NetMessage[];
  closed: () => boolean;
  deliver: (m: NetMessage) => void;
}

export function end(): End {
  const outbox: NetMessage[] = [];
  let receive: (m: NetMessage) => void = () => undefined;
  let closed = false;
  const conn = {
    send: (m: NetMessage) => void (closed ? undefined : outbox.push(m)),
    onMessage: (cb: (m: NetMessage) => void) => { receive = cb; },
    onClose: () => undefined,
    close: () => { closed = true; },
  };
  return { conn: conn as unknown as PeerConnection, outbox, closed: () => closed, deliver: (m) => receive(m) };
}

export type Shell = { [K in keyof OnlineShell]: ReturnType<typeof vi.fn> };

export interface Page {
  flow: OnlineFlow;
  shell: Shell;
}

export function page(): Page {
  const shell = { show: vi.fn(), showOverlay: vi.fn(), startMatch: vi.fn(), pickFighter: vi.fn(), showTitle: vi.fn() };
  return { flow: new OnlineFlow(shell, () => FIXED_RANDOM), shell };
}

export function call<T>(p: Page, name: string, ...args: unknown[]): T {
  return (p.flow as unknown as Record<string, (...a: unknown[]) => T>)[name](...args);
}

/** A guest page and both ends of its connection to the host. */
export interface Guest extends Page {
  atHost: End;
  atGuest: End;
}

export interface Room {
  host: Page;
  guests: Guest[];
}

export function connect(host: Page): Guest {
  const guest = page();
  const atHost = end();
  const atGuest = end();
  call(host, 'connected', atHost.conn, NetRole.Host);
  (guest.flow as unknown as { peerId: string }).peerId = TEST_PEER_ID;
  call(guest, 'connected', atGuest.conn, NetRole.Guest);
  return { ...guest, atHost, atGuest };
}

/** Delivers every queued message both ways until nothing is left. */
export function settle(room: Room): void {
  let moved = true;
  while (moved) {
    moved = false;
    for (const g of room.guests) {
      for (const m of g.atHost.outbox.splice(0)) { g.atGuest.deliver(m); moved = true; }
      for (const m of g.atGuest.outbox.splice(0)) { g.atHost.deliver(m); moved = true; }
    }
  }
}

export function pickVia(p: Page, fighterId: string): void {
  call(p, 'pick');
  p.shell.pickFighter.mock.calls.at(-1)?.[0](fighterId);
}

/** A 2v2 room with the host and three guests, all picked and in the lobby. */
export function teamsRoom(): Room {
  const host = page();
  const room: Room = { host, guests: [connect(host)] };
  call(host, 'changeMode', OnlineMode.Teams, 2);
  room.guests.push(connect(host), connect(host));
  [host, ...room.guests].forEach((p, i) => pickVia(p, PICKS[i]));
  settle(room);
  return room;
}

export function started(p: Page): number {
  return p.shell.startMatch.mock.calls.length;
}

export function planOf(p: Page): MatchPlan {
  return p.shell.startMatch.mock.calls[0][0];
}

export function netOf(p: Page): OnlineMatchNet {
  return p.shell.startMatch.mock.calls[0][2];
}

/** The seats in a page's copy of the room roster. */
export function seatsOf(p: Page): number[] {
  return (p.flow as unknown as { room: RoomState }).room.members.map((m) => m.seat);
}

export function startedRoom(): Room {
  const room = teamsRoom();
  call(room.host, 'startAsHost');
  settle(room);
  return room;
}
