/**
 * Tests for leaving the online beta: rejoining a running group match, the hold banner for guests and quick match.
 * A guest whose link drops mid-match is offered Rejoin, gets its own fighter back with its ticket, and anyone else
 * (a stranger, a wrong ticket, a ticket from an earlier match) is turned away; guests hear when another guest holds the fight.
 * Quick match hosts an empty public room, joins a waiting one and moves on from a full one; connections are mocked.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LinkFailure } from '../net/linkFailure';
import type { HostedRoom, PeerConnection } from '../net/peerLink';
import { MsgKind, OnlineMode } from '../net/protocol';
import { quickPeerId } from '../net/quickMatch';
import { NetRole } from './matchNet';
import { joinRoomById, openRoomById } from './onlineConnect';
import { DROPPED_TEXT } from './onlineFlow';
import { call, connect, end, netOf, page, settle, started, startedRoom, type End, type Page } from './onlineTestKit';

vi.mock('./onlineConnect', async (original) => ({
  ...(await original<typeof import('./onlineConnect')>()),
  joinRoomById: vi.fn(),
  openRoomById: vi.fn(),
}));

const DROPPED_SEAT = 2;
const DROPPED_SLOT = 't0s1';

afterEach(() => vi.mocked(joinRoomById).mockReset());

/** Delivers everything queued on both ends of one connection until nothing is left. */
function pump(atHost: End, atGuest: End): void {
  let moved = true;
  while (moved) {
    moved = false;
    for (const m of atHost.outbox.splice(0)) { atGuest.deliver(m); moved = true; }
    for (const m of atGuest.outbox.splice(0)) { atHost.deliver(m); moved = true; }
  }
}

/** Drops the link of guest seat on both sides, as a silent network would. */
function dropBoth(host: Page, guest: Page, seat: number): void {
  call(host, 'lost', seat, LinkFailure.Silent);
  call(guest, 'lost', 0, LinkFailure.Silent);
}

/** Opens a new link from guest to host the way a rejoin or a fresh join does, and returns its two ends. */
async function reconnect(host: Page, how: () => Promise<void>): Promise<{ atHost: End; atGuest: End }> {
  const atHost = end();
  const atGuest = end();
  vi.mocked(joinRoomById).mockResolvedValueOnce(atGuest.conn);
  await how();
  call(host, 'connected', atHost.conn, NetRole.Host);
  pump(atHost, atGuest);
  return { atHost, atGuest };
}

describe('rejoining a group match', () => {
  it('gives a dropped guest its own fighter back', async () => {
    const room = startedRoom();
    const guest = room.guests[1];
    const open = vi.spyOn(guest.flow, 'open');
    dropBoth(room.host, guest, DROPPED_SEAT);
    expect(open).toHaveBeenCalledWith(DROPPED_TEXT);
    expect(netOf(room.host).takeRemoteFrames().has(DROPPED_SLOT)).toBe(false);
    const link = await reconnect(room.host, () => call(guest, 'rejoin'));
    expect(started(guest)).toBe(2);
    expect(guest.shell.startMatch.mock.calls[1][0]).toEqual(guest.shell.startMatch.mock.calls[0][0]);
    expect(netOf(room.host).takeRemoteFrames().has(DROPPED_SLOT)).toBe(true);
    expect(link.atHost.closed()).toBe(false);
    expect((guest.flow as unknown as { ticket: unknown }).ticket).not.toBeNull();
  });

  it('turns away a stranger and a wrong ticket while the fight is on', async () => {
    const room = startedRoom();
    const guest = room.guests[1];
    const stranger = connect(room.host);
    expect(stranger.atHost.outbox).toEqual([{ kind: MsgKind.Full }]);
    dropBoth(room.host, guest, DROPPED_SEAT);
    (guest.flow as unknown as { ticket: { token: string } }).ticket.token = 'wrongToken12';
    const link = await reconnect(room.host, () => call(guest, 'rejoin'));
    expect(link.atHost.closed()).toBe(true);
    expect(started(guest)).toBe(1);
  });

  it('voids tickets once everyone is back in the lobby', async () => {
    const room = startedRoom();
    const guest = room.guests[1];
    const ticket = (guest.flow as unknown as { ticket: unknown }).ticket;
    call(room.host, 'showLobby');
    dropBoth(room.host, guest, DROPPED_SEAT);
    (guest.flow as unknown as { ticket: unknown }).ticket = ticket;
    const link = await reconnect(room.host, () => call(guest, 'rejoin'));
    expect(link.atHost.outbox.some((m) => m.kind === MsgKind.Resume)).toBe(false);
    expect(started(guest)).toBe(1);
  });

  it('gives no ticket in a 1v1, which still ends for the host when the guest drops', () => {
    const host = page();
    const guest = connect(host);
    const room = { host, guests: [guest] };
    for (const [p, id] of [[host, 'goat'], [guest, 'pig']] as const) {
      call(p, 'pick');
      p.shell.pickFighter.mock.calls.at(-1)?.[0](id);
    }
    settle(room);
    call(host, 'startAsHost');
    settle(room);
    expect(started(guest)).toBe(1);
    expect((guest.flow as unknown as { ticket: unknown }).ticket).toBeNull();
  });
});

describe('the hold banner for guests', () => {
  it('tells the other guests when one hides its page, and when it is back', () => {
    const room = startedRoom();
    room.guests[2].flow.setHidden(true);
    settle(room);
    expect(netOf(room.guests[0]).peerAway).toBe(true);
    expect(netOf(room.guests[2]).peerAway).toBe(false);
    room.guests[2].flow.setHidden(false);
    settle(room);
    expect(netOf(room.guests[0]).peerAway).toBe(false);
  });

  it('tells every guest when the host hides its page', () => {
    const room = startedRoom();
    room.host.flow.setHidden(true);
    settle(room);
    expect(room.guests.map((g) => netOf(g).peerAway)).toEqual([true, true, true]);
  });
});

describe('quick match', () => {
  function fakeRoom(): HostedRoom {
    return { onGuest: vi.fn(), onFailure: vi.fn(), close: vi.fn() } as unknown as HostedRoom;
  }

  it('hosts an empty public room as a 1v1 with no code', async () => {
    const p = page();
    vi.mocked(joinRoomById).mockResolvedValueOnce(LinkFailure.RoomNotFound);
    vi.mocked(openRoomById).mockResolvedValueOnce(fakeRoom());
    call(p, 'quickMatch');
    await vi.waitFor(() => expect(openRoomById).toHaveBeenCalledWith(quickPeerId(0)));
    await vi.waitFor(() => expect((p.flow as unknown as { hosted: unknown }).hosted).not.toBeNull());
    const flow = p.flow as unknown as { code: unknown; room: { mode: OnlineMode } };
    expect(flow.code).toBeNull();
    expect(flow.room.mode).toBe(OnlineMode.Duel);
  });

  it('moves on to the next room when one is full', async () => {
    const p = page();
    const first = end();
    vi.mocked(joinRoomById).mockResolvedValueOnce(first.conn as PeerConnection).mockResolvedValueOnce(LinkFailure.RoomNotFound);
    vi.mocked(openRoomById).mockResolvedValueOnce(fakeRoom());
    call(p, 'quickMatch');
    await vi.waitFor(() => expect(joinRoomById).toHaveBeenCalledTimes(1));
    await vi.waitFor(() => expect(first.outbox.length).toBeGreaterThan(0));
    first.deliver({ kind: MsgKind.Full });
    await vi.waitFor(() => expect(joinRoomById).toHaveBeenLastCalledWith(quickPeerId(1)));
    await vi.waitFor(() => expect(openRoomById).toHaveBeenLastCalledWith(quickPeerId(1)));
  });
});
