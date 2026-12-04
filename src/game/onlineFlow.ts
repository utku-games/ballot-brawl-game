/**
 * The online room flow: the online menu, hosting or joining a room, the lobby, starting matches, results and leaving.
 * The host keeps one PeerJS connection per guest (up to three), seats each in join order, broadcasts the room and its
 * match states to all of them and hands a dropped guest's fighter to the CPU; a guest keeps one connection to the host.
 * Screens and matches go through the OnlineShell the game app provides, so this flow never touches the renderer.
 */
import type { Rng } from '@utku/engine';
import { NetProtocolError } from '../core/errors';
import { failureForConnectivity, LinkFailure } from '../net/linkFailure';
import { browserOnline } from '../net/onlineStatus';
import { HostedRoom, joinRoom, NetLinkError, openRoom, type PeerConnection } from '../net/peerLink';
import { HOST_SEAT, MsgKind, OnlineMode, PROTOCOL_VERSION, type Lineup, type NetMessage } from '../net/protocol';
import { LinkSet } from '../net/linkSet';
import { makeRoomCode, normalizeRoomCode } from '../net/roomCode';
import type { Screen } from '../ui/screenKit';
import { lobbyScreen, onlineMenuScreen, onlineResultScreen, statusScreen } from '../ui/screens/onlineScreens';
import { ArenaKind } from '../view/arenaKinds';
import { NetRole, type MatchNet } from './matchNet';
import type { MatchPlan } from './matchPlan';
import type { MatchOutcome } from './matchSession';
import { OnlineMatchNet } from './onlineMatchNet';
import { failureText } from './linkFailureText';
import { lobbyView } from './onlineLobbyView';
import { checkLineup, duelLineup, lineupFighters, lineupPlan, lineupResult, seatSlots, startMessage } from './onlinePlan';
import {
  canStart, checkLayout, DropEffect, dropEffect, newRoom, roomLineup, seatGuest, setHere, setMode, setPick, unseat, type RoomState,
} from './onlineRoom';
import { OfferOutcome, StartOffer } from './startOffer';

/** What the flow needs from the game app. */
export interface OnlineShell {
  show(make: (parent: HTMLElement) => Screen, arena: ArenaKind | null): void;
  showOverlay(make: (parent: HTMLElement) => Screen): void;
  startMatch(plan: MatchPlan, onEnd: (o: MatchOutcome) => void, net: MatchNet, onQuit: () => void): void;
  pickFighter(onPick: (fighterId: string) => void, onBack: () => void): void;
  showTitle(): void;
}

const MENU_ARENA = ArenaKind.Rooftop;
/** Attempts at a fresh room code when the first one is already taken. */
const HOST_ATTEMPTS = 3;

/** How often the keep-alive check runs. */
const PULSE_MS = 500;
const BAD_CODE_TEXT = 'Room codes are five letters and numbers.';
const LEFT_TEXT = 'Your opponent left the game.';
const HOST_LEFT_TEXT = 'The host closed the room.';
const FULL_TEXT = 'That room is full or already fighting. Ask the host for a new room.';

export class OnlineFlow {
  /** Open connections by seat: one per guest on the host, the host's on a guest. */
  private readonly links = new LinkSet<PeerConnection>();
  private hosted: HostedRoom | null = null;
  private role = NetRole.Host;
  private room: RoomState = newRoom();
  /** This page's seat: the host's, or on a guest the seat the host gave it (null until it arrives). */
  private mySeat: number | null = HOST_SEAT;
  /** Host: the seat the next guest gets. */
  private nextSeat = HOST_SEAT + 1;
  private code: string | null = null;
  private net: OnlineMatchNet | null = null;
  private inLobby = false;
  /** Host: the match offered to the guests, begun or withdrawn by their answers; null when none is waiting. */
  private offered: StartOffer<Lineup> | null = null;
  private pulse: ReturnType<typeof setInterval> | null = null;
  /** Bumped on every leave, so replies to an abandoned attempt are ignored. */
  private attempt = 0;

  /** isOnline defaults to the browser's navigator.onLine (browserOnline); tests pass their own. */
  constructor(private readonly shell: OnlineShell, private readonly rng: Rng, private readonly isOnline: () => boolean = browserOnline) {}

  /** Shows the online menu, with an error line or null; offline, the line says online play needs a connection. */
  open(error: string | null): void {
    this.inLobby = false;
    const line = error ?? (this.isOnline() ? null : this.explain(LinkFailure.Offline));
    this.shell.show((p) => onlineMenuScreen(p, line, {
      onHost: () => void this.host(),
      onJoin: (typed) => this.joinTyped(typed),
      onBack: () => this.shell.showTitle(),
    }), MENU_ARENA);
  }

  private status(title: string, message: string, onCancel: () => void): void {
    this.inLobby = false;
    this.shell.show((p) => statusScreen(p, title, message, 'Cancel', onCancel), MENU_ARENA);
  }

  /** The sentence for failure, reported as Offline when the device has no connection. */
  private explain(failure: LinkFailure): string {
    return failureText(failureForConnectivity(failure, this.isOnline()));
  }

  private async host(): Promise<void> {
    if (!this.isOnline()) return this.open(this.explain(LinkFailure.Offline));
    const attempt = ++this.attempt;
    this.status('Opening a room', 'Connecting...', () => this.leave(null));
    for (let i = 0; i < HOST_ATTEMPTS; i += 1) {
      const code = makeRoomCode(this.rng);
      try {
        const room = await openRoom(code);
        if (attempt !== this.attempt) return room.close();
        return this.hosting(room, code);
      } catch (e) {
        if (!(e instanceof NetLinkError)) throw e;
        if (attempt !== this.attempt) return;
        if (e.failure !== LinkFailure.CodeTaken) return this.open(this.explain(e.failure));
      }
    }
    this.open(this.explain(LinkFailure.CodeTaken));
  }

  /** Host: the room is open under code; the lobby shows it while guests join. */
  private hosting(room: HostedRoom, code: string): void {
    this.hosted = room;
    this.code = code;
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
    const attempt = ++this.attempt;
    this.status('Joining room', `Connecting to ${code}...`, () => this.leave(null));
    try {
      const conn = await joinRoom(code);
      if (attempt !== this.attempt) return conn.close();
      this.code = code;
      this.connected(conn, NetRole.Guest);
    } catch (e) {
      if (!(e instanceof NetLinkError)) throw e;
      if (attempt === this.attempt) this.open(this.explain(e.failure));
    }
  }

  /** A connection opened: a guest's link to its host, or a guest arriving in this host's room (the first opens the lobby). */
  private connected(conn: PeerConnection, role: NetRole): void {
    if (this.pulse === null) {
      this.openLobby(role);
      if (role === NetRole.Host) this.showLobby();
    }
    if (role === NetRole.Host) return this.admit(conn);
    this.listen(HOST_SEAT, conn);
    conn.send({ kind: MsgKind.Hello, version: PROTOCOL_VERSION });
    this.showLobby();
  }

  private openLobby(role: NetRole): void {
    this.role = role;
    this.room = newRoom();
    this.mySeat = role === NetRole.Host ? HOST_SEAT : null;
    this.nextSeat = HOST_SEAT + 1;
    this.offered = null;
    this.net = null;
    this.inLobby = false;
    this.pulse = setInterval(() => this.checkPulse(), PULSE_MS);
  }

  private listen(seat: number, conn: PeerConnection): void {
    this.links.add(seat, conn, Date.now());
    conn.onMessage((m) => this.receive(seat, m));
    conn.onClose((failure) => this.lost(seat, failure));
  }

  /** Host: seats a new guest and sends it the room, or turns it away when the room is full or fighting. */
  private admit(conn: PeerConnection): void {
    const seat = this.nextSeat;
    this.nextSeat += 1;
    const room = this.net || this.offered ? null : seatGuest(this.room, seat);
    if (!room) {
      conn.send({ kind: MsgKind.Full });
      return conn.close();
    }
    this.room = room;
    this.listen(seat, conn);
    conn.send({ kind: MsgKind.Hello, version: PROTOCOL_VERSION });
    conn.send({ kind: MsgKind.Welcome, seat });
    conn.send({ kind: MsgKind.Mode, mode: room.mode, sides: room.sides });
    conn.send({ kind: MsgKind.Settings, arena: room.arena, extras: room.extras });
    this.roomChanged();
  }

  private checkPulse(): void {
    for (const seat of this.links.pulse(Date.now())) this.lost(seat, LinkFailure.Silent);
  }

  private receive(seat: number, m: Readonly<NetMessage>): void {
    if (!this.links.has(seat)) return;
    this.links.heard(seat, Date.now());
    switch (m.kind) {
      case MsgKind.Ping:
      case MsgKind.Hello:
        return;
      case MsgKind.Away:
        this.links.setAway(seat, m.away);
        return this.syncAway();
      case MsgKind.Leave:
        return this.lost(seat, null);
      case MsgKind.Input:
      case MsgKind.State:
        this.net?.receive(seat, m);
        return;
      default:
        return this.role === NetRole.Host ? this.fromGuest(seat, m) : this.fromHost(m);
    }
  }

  /** Host: a guest's lobby message. */
  private fromGuest(seat: number, m: Readonly<NetMessage>): void {
    if (m.kind === MsgKind.Here) {
      if (this.room.members.find((x) => x.seat === seat)?.here === m.inLobby) return;
      this.room = setHere(this.room, seat, m.inLobby);
      this.roomChanged();
    } else if (m.kind === MsgKind.Pick) {
      this.room = setPick(this.room, seat, m.fighterId);
      this.roomChanged();
    } else if (m.kind === MsgKind.Ready) {
      this.acceptReady(seat, m.accepted);
    }
  }

  /** Guest: a lobby message from the host. */
  private fromHost(m: Readonly<NetMessage>): void {
    switch (m.kind) {
      case MsgKind.Welcome:
        this.mySeat = m.seat;
        return this.refreshLobby();
      case MsgKind.Roster:
        this.room = { ...this.room, members: m.members };
        return this.refreshLobby();
      case MsgKind.Mode:
        checkLayout(m.mode, m.sides);
        this.room = { ...this.room, mode: m.mode, sides: m.sides };
        return this.refreshLobby();
      case MsgKind.Settings:
        this.room = { ...this.room, arena: m.arena, extras: m.extras };
        return this.refreshLobby();
      case MsgKind.Start:
      case MsgKind.StartGroup:
        return this.answerStart(m.kind === MsgKind.Start ? duelLineup(m, this.seatOrFail()) : checkLineup(m, this.mySeat));
      case MsgKind.Cancel:
        if (this.net) this.showLobby();
        return;
      case MsgKind.Full:
        return this.leave(FULL_TEXT);
      default:
        return;
    }
  }

  private seatOrFail(): number {
    if (this.mySeat === null) throw new NetProtocolError('Start before the host gave a seat');
    return this.mySeat;
  }

  /** A link ended: on a guest the room is gone; on the host the guest's seat is dropped. */
  private lost(seat: number, failure: LinkFailure | null): void {
    if (!this.links.has(seat)) return;
    if (this.role === NetRole.Host) return this.dropGuest(seat, failure);
    const left = this.room.mode === OnlineMode.Duel ? LEFT_TEXT : HOST_LEFT_TEXT;
    this.leave(failure === null ? left : this.explain(failure));
  }

  /** Host: a guest left or went silent; a 1v1 room closes, otherwise the seat frees up or the CPU takes its fighter. */
  private dropGuest(seat: number, failure: LinkFailure | null): void {
    this.links.remove(seat)?.close();
    if (dropEffect(this.room.mode, this.net !== null) === DropEffect.EndRoom) {
      return this.leave(failure === null ? LEFT_TEXT : this.explain(failure));
    }
    this.net?.dropGuest(seat);
    this.room = unseat(this.room, seat);
    if (this.offered) this.settleOffer(this.offered, this.offered.dropped(seat));
    this.syncAway();
    this.roomChanged();
  }

  private syncAway(): void {
    if (this.net) this.net.peerAway = this.links.anyAway();
  }

  /** Host: sends everyone the roster and redraws the lobby. */
  private roomChanged(): void {
    if (this.role === NetRole.Host) this.links.broadcast({ kind: MsgKind.Roster, members: this.room.members });
    this.refreshLobby();
  }

  private refreshLobby(): void {
    if (this.inLobby) this.showLobby();
  }

  private showLobby(): void {
    this.net = null;
    if (!this.inLobby) this.announceHere(true);
    this.inLobby = true;
    const view = lobbyView(this.room, this.mySeat, this.role === NetRole.Host, this.code);
    this.shell.show((p) => lobbyScreen(p, view, {
      onPick: () => this.pick(),
      onMode: (mode, sides) => this.changeMode(mode, sides),
      onArena: (a) => this.changeSettings(a, this.room.extras),
      onExtras: (on) => this.changeSettings(this.room.arena, on),
      onStart: () => this.startAsHost(),
      onLeave: () => this.leave(null),
    }), this.room.arena);
  }

  /** Tells the room whether this page is on the lobby screen. */
  private announceHere(here: boolean): void {
    if (this.role === NetRole.Guest) return this.links.broadcast({ kind: MsgKind.Here, inLobby: here });
    this.room = setHere(this.room, HOST_SEAT, here);
    this.links.broadcast({ kind: MsgKind.Roster, members: this.room.members });
  }

  private pick(): void {
    this.inLobby = false;
    this.announceHere(false);
    this.shell.pickFighter((id) => {
      if (this.mySeat !== null) this.room = setPick(this.room, this.mySeat, id);
      if (this.role === NetRole.Guest) this.links.broadcast({ kind: MsgKind.Pick, fighterId: id });
      this.showLobby();
    }, () => this.showLobby());
  }

  private changeSettings(arena: ArenaKind, extras: boolean): void {
    this.room = { ...this.room, arena, extras };
    this.links.broadcast({ kind: MsgKind.Settings, arena, extras });
    this.showLobby();
  }

  private changeMode(mode: OnlineMode, sides: number): void {
    const next = setMode(this.room, mode, sides);
    if (!next) return;
    this.room = next;
    this.links.broadcast({ kind: MsgKind.Mode, mode, sides });
    this.showLobby();
  }

  /** Host: offers the match to every guest; each answers, and the host begins only when all accepted. */
  private startAsHost(): void {
    if (this.role !== NetRole.Host || this.offered || !canStart(this.room)) return;
    const lineup = roomLineup(this.room, this.rng);
    this.offered = new StartOffer(lineup, this.links.seats());
    this.links.broadcast(startMessage(lineup));
  }

  private acceptReady(seat: number, accepted: boolean): void {
    if (!this.offered) return this.refreshLobby();
    this.settleOffer(this.offered, this.offered.answer(seat, accepted));
  }

  /** Host: begins the offered match once everyone accepted, or withdraws it from those who began after a decline. */
  private settleOffer(offer: StartOffer<Lineup>, outcome: OfferOutcome): void {
    if (outcome === OfferOutcome.Wait) return;
    this.offered = null;
    if (outcome === OfferOutcome.Begin) return this.beginMatch(offer.info);
    for (const seat of offer.acceptedSeats()) this.links.sendTo(seat, { kind: MsgKind.Cancel });
    this.refreshLobby();
  }

  /** Guest: accepts a start offer on the lobby screen and begins; declines it while choosing a fighter. */
  private answerStart(lineup: Lineup): void {
    this.links.broadcast({ kind: MsgKind.Ready, accepted: this.inLobby });
    if (this.inLobby) this.beginMatch(lineup);
  }

  private beginMatch(lineup: Lineup): void {
    const seat = this.mySeat;
    if (this.links.size === 0 || seat === null) return;
    this.inLobby = false;
    if (this.role === NetRole.Host) this.room = { ...this.room, members: this.room.members.map((m) => ({ ...m, here: false })) };
    const guests = this.role === NetRole.Host ? [...seatSlots(lineup)].filter(([s]) => s !== HOST_SEAT && this.links.has(s)) : [];
    const net = new OnlineMatchNet(this.role, (m) => this.links.broadcast(m), lineupFighters(lineup), new Map(guests), this.links.anyAway());
    this.net = net;
    this.shell.startMatch(lineupPlan(lineup, seat), (o) => this.showResult(lineup, o), net, () => this.leave(null));
  }

  private showResult(lineup: Readonly<Lineup>, outcome: Readonly<MatchOutcome>): void {
    const result = lineupResult(lineup, outcome.winner);
    this.shell.showOverlay((p) => onlineResultScreen(p, result.title, result.card, () => this.showLobby(), () => this.leave(null)));
  }

  /** Tells the room when this page is hidden or shown, so a short app switch does not end the link. */
  setHidden(hidden: boolean): void {
    if (this.links.size === 0) return;
    if (!hidden) this.links.resumed(Date.now());
    this.links.broadcast({ kind: MsgKind.Away, away: hidden });
  }

  /** Tells the room and closes every connection and the hosted room, without changing screens (used when the page closes). */
  disconnect(): void {
    this.attempt += 1;
    if (this.pulse !== null) clearInterval(this.pulse);
    this.pulse = null;
    this.offered = null;
    this.links.broadcast({ kind: MsgKind.Leave });
    for (const seat of this.links.seats()) this.links.remove(seat)?.close();
    this.hosted?.close();
    this.hosted = null;
    this.code = null;
    this.net = null;
    this.inLobby = false;
  }

  /** Ends any room or connection; message null returns to the title, otherwise the online menu shows it. */
  leave(message: string | null): void {
    this.disconnect();
    if (message === null) this.shell.showTitle();
    else this.open(message);
  }
}
