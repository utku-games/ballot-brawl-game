/**
 * Tests for online rooms with several guests, with one host flow and up to four guest flows joined by in-memory
 * connections whose messages are delivered by hand.
 * They cover seating and turning away, a 2v2 start on every page, each guest's controls reaching only its own fighter,
 * match states reaching every guest, a withdrawn offer, a guest dropping mid-match and the host leaving.
 * Each guest page must build the same match as the host, with its own fighter as Player 1.
 */
import { describe, expect, it, vi } from 'vitest';
import { createMatch } from '../fight/matchSetup';
import { EMPTY_FRAME, PlayerId } from '../input/controlFrame';
import type { PeerConnection } from '../net/peerLink';
import { MsgKind, OnlineMode, type NetMessage } from '../net/protocol';
import { NetRole } from './matchNet';
import { buildMatchSetup, initialAssignment, type MatchPlan } from './matchPlan';
import { OnlineFlow, type OnlineShell } from './onlineFlow';
import type { OnlineMatchNet } from './onlineMatchNet';
import type { RoomState } from './onlineRoom';

const FIXED_RANDOM = 0.5;
const PICKS = ['goat', 'pig', 'bull', 'beyonce', 'lady-gaga'];
const HOST_LEFT_TEXT = 'The host closed the room.';
const FULL_TEXT = 'That room is full or already fighting. Ask the host for a new room.';

/** One end of an in-memory connection: what it sent and not yet delivered, and its message handler. */
interface End {
  conn: PeerConnection;
  outbox: NetMessage[];
  closed: () => boolean;
  deliver: (m: NetMessage) => void;
}

function end(): End {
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

type Shell = { [K in keyof OnlineShell]: ReturnType<typeof vi.fn> };

interface Page {
  flow: OnlineFlow;
  shell: Shell;
}

function page(): Page {
  const shell = { show: vi.fn(), showOverlay: vi.fn(), startMatch: vi.fn(), pickFighter: vi.fn(), showTitle: vi.fn() };
  return { flow: new OnlineFlow(shell, () => FIXED_RANDOM), shell };
}

function call<T>(p: Page, name: string, ...args: unknown[]): T {
  return (p.flow as unknown as Record<string, (...a: unknown[]) => T>)[name](...args);
}

/** A guest page and both ends of its connection to the host. */
interface Guest extends Page {
  atHost: End;
  atGuest: End;
}

interface Room {
  host: Page;
  guests: Guest[];
}

function connect(host: Page): Guest {
  const guest = page();
  const atHost = end();
  const atGuest = end();
  call(host, 'connected', atHost.conn, NetRole.Host);
  call(guest, 'connected', atGuest.conn, NetRole.Guest);
  return { ...guest, atHost, atGuest };
}

/** Delivers every queued message both ways until nothing is left. */
function settle(room: Room): void {
  let moved = true;
  while (moved) {
    moved = false;
    for (const g of room.guests) {
      for (const m of g.atHost.outbox.splice(0)) { g.atGuest.deliver(m); moved = true; }
      for (const m of g.atGuest.outbox.splice(0)) { g.atHost.deliver(m); moved = true; }
    }
  }
}

function pickVia(p: Page, fighterId: string): void {
  call(p, 'pick');
  p.shell.pickFighter.mock.calls.at(-1)?.[0](fighterId);
}

/** A 2v2 room with the host and three guests, all picked and in the lobby. */
function teamsRoom(): Room {
  const host = page();
  const room: Room = { host, guests: [connect(host)] };
  call(host, 'changeMode', OnlineMode.Teams, 2);
  room.guests.push(connect(host), connect(host));
  [host, ...room.guests].forEach((p, i) => pickVia(p, PICKS[i]));
  settle(room);
  return room;
}

function started(p: Page): number {
  return p.shell.startMatch.mock.calls.length;
}

function planOf(p: Page): MatchPlan {
  return p.shell.startMatch.mock.calls[0][0];
}

function netOf(p: Page): OnlineMatchNet {
  return p.shell.startMatch.mock.calls[0][2];
}

/** The seats in a page's copy of the room roster. */
function seatsOf(p: Page): number[] {
  return (p.flow as unknown as { room: RoomState }).room.members.map((m) => m.seat);
}

function startedRoom(): Room {
  const room = teamsRoom();
  call(room.host, 'startAsHost');
  settle(room);
  return room;
}

describe('online rooms with several guests', () => {
  it('seats guests in join order and turns away one too many', () => {
    const room = teamsRoom();
    const extra = connect(room.host);
    expect(extra.atHost.outbox).toEqual([{ kind: MsgKind.Full }]);
    expect(extra.atHost.closed()).toBe(true);
    const open = vi.spyOn(extra.flow, 'open');
    extra.atGuest.deliver(extra.atHost.outbox[0]);
    expect(open).toHaveBeenCalledWith(FULL_TEXT);
  });

  it('turns away a second guest in a 1v1 room', () => {
    const host = page();
    connect(host);
    const second = connect(host);
    expect(second.atHost.outbox).toEqual([{ kind: MsgKind.Full }]);
  });

  it('starts a 2v2 on every page with the same match and each page on its own fighter', () => {
    const room = startedRoom();
    expect([room.host, ...room.guests].map(started)).toEqual([1, 1, 1, 1]);
    const hostPlan = planOf(room.host);
    expect(hostPlan.teams.map((t) => t.map((s) => s.fighterId))).toEqual([['goat', 'bull'], ['pig', 'beyonce']]);
    const own = [room.host, ...room.guests].map((p) => initialAssignment(planOf(p)).get(PlayerId.One));
    expect(own).toEqual(['t0s0', 't1s0', 't0s1', 't1s1']);
    for (const g of room.guests) expect(buildMatchSetup(planOf(g))).toEqual(buildMatchSetup(hostPlan));
  });

  it('routes each guest controls to its own fighter and streams states to every guest', () => {
    const room = startedRoom();
    netOf(room.guests[1]).sendFrame({ ...EMPTY_FRAME, punch: true });
    netOf(room.guests[2]).sendFrame({ ...EMPTY_FRAME, moveX: 1 });
    settle(room);
    const frames = netOf(room.host).takeRemoteFrames();
    expect(frames.get('t0s1')?.punch).toBe(true);
    expect(frames.get('t1s1')?.moveX).toBe(1);
    expect(frames.get('t1s0')).toEqual(EMPTY_FRAME);
    expect(frames.has('t0s0')).toBe(false);
    const state = createMatch(buildMatchSetup(planOf(room.host)));
    netOf(room.host).publish(state);
    settle(room);
    for (const g of room.guests) expect(netOf(g).takeStates(1)).toHaveLength(1);
  });

  it('withdraws the offer from guests who began when another declines', () => {
    const room = teamsRoom();
    call(room.guests[2], 'pick');
    call(room.host, 'startAsHost');
    for (const g of room.guests) for (const m of g.atHost.outbox.splice(0)) g.atGuest.deliver(m);
    expect(room.guests.map(started)).toEqual([1, 1, 0]);
    settle(room);
    expect(started(room.host)).toBe(0);
    for (const g of room.guests.slice(0, 2)) {
      const lastShow = Math.max(...g.shell.show.mock.invocationCallOrder);
      expect(lastShow).toBeGreaterThan(g.shell.startMatch.mock.invocationCallOrder[0]);
    }
  });

  it('hands a guest that drops mid-match to the CPU and plays on for everyone else', () => {
    const room = startedRoom();
    const open = vi.spyOn(room.host.flow, 'open');
    const quitter = room.guests[1];
    call(quitter, 'leave', null);
    settle(room);
    expect(open).not.toHaveBeenCalled();
    expect(room.host.shell.showTitle).not.toHaveBeenCalled();
    expect(quitter.atHost.closed()).toBe(true);
    expect(netOf(room.host).takeRemoteFrames().has('t0s1')).toBe(false);
    netOf(room.host).publish(createMatch(buildMatchSetup(planOf(room.host))));
    expect([room.guests[0], room.guests[2]].map((g) => g.atHost.outbox.at(-1)?.kind)).toEqual([MsgKind.State, MsgKind.State]);
    expect(quitter.atHost.outbox).toHaveLength(0);
    settle(room);
    for (const p of [room.host, room.guests[0], room.guests[2]]) expect(seatsOf(p)).toEqual([0, 1, 3]);
  });

  it('ends the match for every guest when the host leaves', () => {
    const room = startedRoom();
    const opens = room.guests.map((g) => vi.spyOn(g.flow, 'open'));
    call(room.host, 'leave', null);
    settle(room);
    for (const open of opens) expect(open).toHaveBeenCalledWith(HOST_LEFT_TEXT);
  });

  it('holds the fight while any guest is away', () => {
    const room = startedRoom();
    const g = room.guests[2];
    g.flow.setHidden(true);
    settle(room);
    expect(netOf(room.host).peerAway).toBe(true);
    g.flow.setHidden(false);
    settle(room);
    expect(netOf(room.host).peerAway).toBe(false);
  });
});
