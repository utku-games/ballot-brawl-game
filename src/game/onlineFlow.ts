/**
 * The online flow: the online menu and every way into a room, on top of the room core (lobby, offers, matches, drops).
 * A player hosts under a fresh code, joins by code or invite link, quick-matches into a public room, or rejoins a
 * running group match after its link dropped, with the ticket the host gave it; the host takes a rejoining guest back
 * into its seat and turns any other newcomer away while a fight is on.
 * Screens and matches go through the OnlineShell the game app provides, so this flow never touches the renderer.
 */
import type { Rng } from '@utku/engine';
import { LinkFailure } from '../net/linkFailure';
import { browserOnline } from '../net/onlineStatus';
import type { HostedRoom, PeerConnection } from '../net/peerLink';
import { HOST_SEAT, MsgKind, OnlineMode, PROTOCOL_VERSION, type NetMessage } from '../net/protocol';
import { FIRST_QUICK_STEP, nextQuickStep, QuickAction, quickPeerId, type QuickOutcome, type QuickStep } from '../net/quickMatch';
import { normalizeRoomCode, peerIdFor } from '../net/roomCode';
import { onlineMenuScreen, statusScreen } from '../ui/screens/onlineScreens';
import { ArenaKind } from '../view/arenaKinds';
import { NetRole } from './matchNet';
import { isFailure, joinRoomById, openFreshRoom, openRoomById } from './onlineConnect';
import { checkLineup, seatSlots } from './onlinePlan';
import { LEFT_TEXT, OnlineRoomCore, turnAway, type OnlineShell } from './onlineRoomCore';

export type { OnlineShell } from './onlineRoomCore';

/** A guest's way back into a running match: the room's PeerJS id, its seat there and its secret. */
interface RejoinTicket {
  peerId: string;
  seat: number;
  token: string;
}

const MENU_ARENA = ArenaKind.Rooftop;
/** How long the host waits for a mid-match newcomer to ask for its seat back before turning it away. */
export const REJOIN_WAIT_MS = 5000;
const BAD_CODE_TEXT = 'Room codes are five letters and numbers.';
const HOST_LEFT_TEXT = 'The host closed the room.';
const FULL_TEXT = 'That room is full or already fighting. Ask the host for a new room.';
export const DROPPED_TEXT = 'Your connection to the fight dropped. The CPU plays your fighter until you rejoin.';
export const QUICK_BUSY_TEXT = 'Every quick-match room is busy right now. Try again in a moment, or host a room.';

export class OnlineFlow extends OnlineRoomCore {
  /** Guest: the ticket for the running match, or the last one after the link dropped, until it is used or void. */
  private ticket: RejoinTicket | null = null;
  /** Guest: this link was opened to rejoin with ticket. */
  private rejoining = false;
  /** Guest: the quick-match step under way, or null outside a quick match. */
  private quick: QuickStep | null = null;

  /** isOnline defaults to the browser's navigator.onLine (browserOnline); tests pass their own. */
  constructor(shell: OnlineShell, rng: Rng, isOnline: () => boolean = browserOnline) {
    super(shell, rng, isOnline);
  }

  /** Shows the online menu, with an error line or null; offline, the line says online play needs a connection. */
  open(error: string | null): void {
    this.inLobby = false;
    const line = error ?? (this.isOnline() ? null : this.explain(LinkFailure.Offline));
    this.shell.show((p) => onlineMenuScreen(p, line, {
      onHost: () => void this.host(),
      onQuick: () => this.quickMatch(),
      onJoin: (typed) => this.joinTyped(typed),
      onRejoin: this.ticket ? () => void this.rejoin() : null,
      onBack: () => this.leave(null),
    }), MENU_ARENA);
  }

  private status(title: string, message: string): void {
    this.inLobby = false;
    this.shell.show((p) => statusScreen(p, title, message, 'Cancel', () => this.leave(null)), MENU_ARENA);
  }

  private async host(): Promise<void> {
    if (!this.isOnline()) return this.open(this.explain(LinkFailure.Offline));
    const attempt = this.fresh();
    this.status('Opening a room', 'Connecting...');
    const opened = await openFreshRoom(this.rng);
    if (attempt !== this.attempt) return isFailure(opened) ? undefined : opened.room.close();
    if (isFailure(opened)) return this.open(this.explain(opened));
    this.hosting(opened.room, opened.code, peerIdFor(opened.code));
  }

  /** Starts a new connection attempt: earlier ones, a quick match and any rejoin ticket are void. */
  private fresh(): number {
    this.ticket = null;
    this.quick = null;
    return ++this.attempt;
  }

  /** Host: the room is open; the lobby shows its code (none for a quick-match room) while guests join. */
  private hosting(room: HostedRoom, code: string | null, peerId: string): void {
    this.hosted = room;
    this.code = code;
    this.peerId = peerId;
    this.quick = null;
    this.openLobby(NetRole.Host);
    this.showLobby();
    room.onGuest((conn) => (this.hosted === room ? this.connected(conn, NetRole.Host) : conn.close()));
    room.onFailure((failure) => {
      if (this.hosted === room) this.leave(this.explain(failure));
    });
  }

  private joinTyped(typed: string): void {
    const code = normalizeRoomCode(typed);
    if (!code) return this.open(BAD_CODE_TEXT);
    void this.join(code);
  }

  /** Joins the room under code (from the menu or an invite link). */
  async join(code: string): Promise<void> {
    if (!this.isOnline()) return this.open(this.explain(LinkFailure.Offline));
    const attempt = this.fresh();
    this.status('Joining room', `Connecting to ${code}...`);
    const failure = await this.reach(attempt, peerIdFor(code));
    if (failure !== null) this.open(this.explain(failure));
    else if (attempt === this.attempt) this.code = code;
  }

  /** Connects to peerId as a guest; null once connected (or abandoned), otherwise the failure. */
  private async reach(attempt: number, peerId: string): Promise<LinkFailure | null> {
    const conn = await joinRoomById(peerId);
    if (attempt !== this.attempt) {
      if (!isFailure(conn)) conn.close();
      return null;
    }
    if (isFailure(conn)) return conn;
    this.peerId = peerId;
    this.connected(conn, NetRole.Guest);
    return null;
  }

  /** Guest: reconnects to the room of the dropped match and asks for its seat back. */
  private async rejoin(): Promise<void> {
    const ticket = this.ticket;
    if (!ticket) return this.open(null);
    const attempt = ++this.attempt;
    this.status('Rejoining', 'Getting back into the fight...');
    this.rejoining = true;
    const failure = await this.reach(attempt, ticket.peerId);
    if (failure === null) return;
    this.rejoining = false;
    this.open(this.explain(failure));
  }

  /** Looks for an opponent in the public quick-match rooms. */
  private quickMatch(): void {
    if (!this.isOnline()) return this.open(this.explain(LinkFailure.Offline));
    const attempt = this.fresh();
    this.quick = FIRST_QUICK_STEP;
    this.status('Quick match', 'Looking for an opponent...');
    void this.quickTry(attempt);
  }

  private async quickTry(attempt: number): Promise<void> {
    const step = this.quick;
    if (!step || attempt !== this.attempt) return;
    if (step.action === QuickAction.GiveUp) return this.leave(QUICK_BUSY_TEXT);
    const peerId = quickPeerId(step.slot);
    if (step.action === QuickAction.Join) {
      const failure = await this.reach(attempt, peerId);
      if (failure !== null) this.quickNext(attempt, failure);
      return;
    }
    const room = await openRoomById(peerId);
    if (attempt !== this.attempt) return isFailure(room) ? undefined : room.close();
    if (isFailure(room)) return this.quickNext(attempt, room);
    this.hosting(room, null, peerId);
  }

  /** The last quick-match step ended with outcome: on to the next one, or the menu with why it stopped. */
  private quickNext(attempt: number, outcome: QuickOutcome): void {
    if (!this.quick || attempt !== this.attempt) return;
    this.quick = nextQuickStep(this.quick, outcome);
    if (this.quick.action === QuickAction.GiveUp && outcome !== 'full' && outcome !== LinkFailure.Unreachable) {
      return this.leave(this.explain(outcome));
    }
    void this.quickTry(attempt);
  }

  /** A connection opened: a guest's link to its host, or a guest arriving in this host's room (the first opens the lobby). */
  private connected(conn: PeerConnection, role: NetRole): void {
    if (this.pulse === null) {
      this.openLobby(role);
      if (role === NetRole.Host) this.showLobby();
    }
    if (role === NetRole.Host) return this.net ? this.awaitRejoin(conn) : this.admit(conn);
    this.listen(HOST_SEAT, conn);
    conn.send({ kind: MsgKind.Hello, version: PROTOCOL_VERSION });
    if (this.rejoining && this.ticket) conn.send({ kind: MsgKind.Rejoin, seat: this.ticket.seat, token: this.ticket.token });
    else this.showLobby();
  }

  /** Host, mid-match: a newcomer may only be a dropped guest coming back with its ticket; anyone else is turned away. */
  private awaitRejoin(conn: PeerConnection): void {
    if (!this.tickets.anyDropped()) return turnAway(conn);
    const timer = setTimeout(() => turnAway(conn), REJOIN_WAIT_MS);
    conn.onMessage((m) => {
      if (m.kind === MsgKind.Hello) return;
      clearTimeout(timer);
      if (m.kind !== MsgKind.Rejoin || !this.restoreGuest(conn, m.seat, m.token)) turnAway(conn);
    });
    conn.onClose(() => clearTimeout(timer));
  }

  /** Host: gives seat its fighter back when its ticket holds; false when it does not. */
  private restoreGuest(conn: PeerConnection, seat: number, token: string): boolean {
    const lineup = this.lineup;
    const slotId = lineup ? seatSlots(lineup).get(seat) : undefined;
    if (!this.net || !lineup || slotId === undefined || !this.tickets.claim(seat, token)) return false;
    const fighterId = lineup.teams.flat().find((s) => s.seat === seat)?.fighterId ?? null;
    this.room = { ...this.room, members: [...this.room.members, { seat, fighterId, here: false }] };
    this.welcome(seat, conn);
    conn.send({ kind: MsgKind.Ticket, token: this.tickets.issue(seat) });
    conn.send({ kind: MsgKind.Resume, ...lineup });
    this.net.restoreGuest(seat, slotId);
    this.relayHold();
    this.roomChanged();
    return true;
  }

  /** Guest: the host's rejoin ticket, the match it rejoined, or a turn-away. */
  protected fromHostEntry(m: Readonly<NetMessage>): void {
    if (m.kind === MsgKind.Ticket) {
      if (this.peerId !== null) this.ticket = { peerId: this.peerId, seat: this.seatOrFail(), token: m.token };
    } else if (m.kind === MsgKind.Resume) {
      this.rejoining = false;
      this.beginMatch(checkLineup(m, this.mySeat));
    } else if (m.kind === MsgKind.Full) {
      this.turnedAway();
    }
  }

  /** Guest: the room said no; a quick match tries the next room, anything else ends on the menu. */
  private turnedAway(): void {
    const quick = this.quick;
    if (!quick) return this.leave(FULL_TEXT);
    this.disconnect();
    this.quick = quick;
    this.quickNext(this.attempt, 'full');
  }

  /** A link ended: on a guest the room is gone, or mid-match it can be rejoined; on the host the guest's seat is dropped. */
  protected lost(seat: number, failure: LinkFailure | null): void {
    if (!this.links.has(seat)) return;
    if (this.role === NetRole.Host) return this.dropGuest(seat, failure);
    const canRejoin = failure !== null && this.net !== null && this.room.mode !== OnlineMode.Duel && this.ticket !== null;
    if (canRejoin) {
      const ticket = this.ticket;
      this.closeAll(false);
      this.ticket = ticket;
      return this.open(DROPPED_TEXT);
    }
    const left = this.room.mode === OnlineMode.Duel ? LEFT_TEXT : HOST_LEFT_TEXT;
    this.leave(failure === null ? left : this.explain(failure));
  }

  /** The guest's ticket is only good for the match it came with; back in the lobby it is void. */
  protected lobbyShown(): void {
    if (this.role === NetRole.Guest) this.ticket = null;
  }

  /** Ends any room or connection and voids a rejoin ticket; message null returns to the title, otherwise the menu shows it. */
  leave(message: string | null): void {
    this.disconnect();
    this.ticket = null;
    this.quick = null;
    this.rejoining = false;
    if (message === null) this.shell.showTitle();
    else this.open(message);
  }
}
