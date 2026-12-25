/**
 * The shared core of the online flow once a room exists: links by seat, the lobby, start offers, matches and drops.
 * The host seats guests in join order, broadcasts the room and match states, hands a dropped guest's fighter to the CPU,
 * issues rejoin tickets for group matches and tells each guest when the fight is held for someone else.
 * OnlineFlow extends it with the menu and the ways into a room (host, join, quick match, rejoin), so screens and
 * matches still go through the OnlineShell and this core never touches the renderer.
 */
import type { Rng } from '@utku/engine';
import { NetProtocolError } from '../core/errors';
import { failureForConnectivity, LinkFailure } from '../net/linkFailure';
import type { HostedRoom, PeerConnection } from '../net/peerLink';
import { HOST_SEAT, MsgKind, OnlineMode, PROTOCOL_VERSION, type Lineup, type NetMessage } from '../net/protocol';
import { RejoinBook } from '../net/rejoinBook';
import { LinkSet } from '../net/linkSet';
import type { Screen } from '../ui/screenKit';
import { lobbyScreen, onlineResultScreen } from '../ui/screens/onlineScreens';
import type { ArenaKind } from '../view/arenaKinds';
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

/** How often the keep-alive check runs. */
const PULSE_MS = 500;
export const LEFT_TEXT = 'Your opponent left the game.';

export abstract class OnlineRoomCore {
  /** Open connections by seat: one per guest on the host, the host's on a guest. */
  protected readonly links = new LinkSet<PeerConnection>();
  protected hosted: HostedRoom | null = null;
  protected role = NetRole.Host;
  protected room: RoomState = newRoom();
  /** This page's seat: the host's, or on a guest the seat the host gave it (null until it arrives). */
  protected mySeat: number | null = HOST_SEAT;
  /** Host: the seat the next guest gets. */
  private nextSeat = HOST_SEAT + 1;
  /** The room code to share, or null for a quick-match room. */
  protected code: string | null = null;
  /** The PeerJS id of the room this page hosts or joined. */
  protected peerId: string | null = null;
  protected net: OnlineMatchNet | null = null;
  /** The match being played, kept so a rejoining guest can be sent it again. */
  protected lineup: Lineup | null = null;
  protected inLobby = false;
  /** Host: the match offered to the guests, begun or withdrawn by their answers; null when none is waiting. */
  protected offered: StartOffer<Lineup> | null = null;
  protected pulse: ReturnType<typeof setInterval> | null = null;
  /** Bumped on every leave, so replies to an abandoned attempt are ignored. */
  protected attempt = 0;
  /** Host: the rejoin tickets of the running match. */
  protected readonly tickets: RejoinBook;
  /** Host: whether this page is hidden, and the hold flag last sent to each guest. */
  private hidden = false;
  private readonly holdSent = new Map<number, boolean>();

  /** isOnline defaults to the browser's navigator.onLine in OnlineFlow; tests pass their own. */
  constructor(protected readonly shell: OnlineShell, protected readonly rng: Rng, protected readonly isOnline: () => boolean) {
    this.tickets = new RejoinBook(rng);
  }

  /** Shows the online menu with an error line or null. */
  abstract open(error: string | null): void;
  /** A link ended: what the page does depends on its role and on whether it can rejoin. */
  protected abstract lost(seat: number, failure: LinkFailure | null): void;
  /** Guest: a host message about rejoining or being turned away. */
  protected abstract fromHostEntry(m: Readonly<NetMessage>): void;

  /** The sentence for failure, reported as Offline when the device has no connection. */
  protected explain(failure: LinkFailure): string {
    return failureText(failureForConnectivity(failure, this.isOnline()));
  }

  protected openLobby(role: NetRole): void {
    this.role = role;
    this.room = newRoom();
    this.mySeat = role === NetRole.Host ? HOST_SEAT : null;
    this.nextSeat = HOST_SEAT + 1;
    this.offered = null;
    this.net = null;
    this.inLobby = false;
    this.pulse = setInterval(() => this.checkPulse(), PULSE_MS);
  }

  protected listen(seat: number, conn: PeerConnection): void {
    this.links.add(seat, conn, Date.now());
    conn.onMessage((m) => this.receive(seat, m));
    conn.onClose((failure) => this.lost(seat, failure));
  }

  /** Host: seats a new guest and sends it the room, or turns it away when the room is full or an offer is out. */
  protected admit(conn: PeerConnection): void {
    const seat = this.nextSeat;
    this.nextSeat += 1;
    const room = this.offered ? null : seatGuest(this.room, seat);
    if (!room) return turnAway(conn);
    this.room = room;
    this.welcome(seat, conn);
    this.roomChanged();
  }

  /** Host: starts listening to seat and sends it the room's settings. */
  protected welcome(seat: number, conn: PeerConnection): void {
    this.listen(seat, conn);
    conn.send({ kind: MsgKind.Hello, version: PROTOCOL_VERSION });
    conn.send({ kind: MsgKind.Welcome, seat });
    conn.send({ kind: MsgKind.Mode, mode: this.room.mode, sides: this.room.sides });
    conn.send({ kind: MsgKind.Settings, arena: this.room.arena, extras: this.room.extras });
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
      default:
        return this.fromHostEntry(m);
    }
  }

  protected seatOrFail(): number {
    if (this.mySeat === null) throw new NetProtocolError('Start before the host gave a seat');
    return this.mySeat;
  }

  /** Host: a guest left or went silent; a 1v1 room closes, otherwise the seat frees up or the CPU takes its fighter. */
  protected dropGuest(seat: number, failure: LinkFailure | null): void {
    this.links.remove(seat)?.close();
    this.holdSent.delete(seat);
    if (dropEffect(this.room.mode, this.net !== null) === DropEffect.EndRoom) {
      return this.leave(failure === null ? LEFT_TEXT : this.explain(failure));
    }
    this.net?.dropGuest(seat);
    if (failure !== null) this.tickets.dropped(seat);
    this.room = unseat(this.room, seat);
    if (this.offered) this.settleOffer(this.offered, this.offered.dropped(seat));
    this.syncAway();
    this.roomChanged();
  }

  private syncAway(): void {
    if (this.net) this.net.peerAway = this.links.anyAway();
    this.relayHold();
  }

  /** Host: tells each guest whether the fight is held for someone else (the host's page or another guest's is hidden). */
  protected relayHold(): void {
    if (this.role !== NetRole.Host) return;
    for (const seat of this.links.seats()) {
      const held = this.hidden || this.links.seats().some((other) => other !== seat && this.links.isAway(other));
      if (this.holdSent.get(seat) === held) continue;
      this.holdSent.set(seat, held);
      this.links.sendTo(seat, { kind: MsgKind.Away, away: held });
    }
  }

  /** Host: sends everyone the roster and redraws the lobby. */
  protected roomChanged(): void {
    if (this.role === NetRole.Host) this.links.broadcast({ kind: MsgKind.Roster, members: this.room.members });
    this.refreshLobby();
  }

  private refreshLobby(): void {
    if (this.inLobby) this.showLobby();
  }

  /** Shows the lobby; any match is over, so its rejoin tickets are void. */
  protected showLobby(): void {
    this.net = null;
    this.lineup = null;
    this.tickets.clear();
    this.lobbyShown();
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

  /** Called whenever the lobby shows, before it is drawn. */
  protected abstract lobbyShown(): void;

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

  /** Starts lineup on this page; the host of a group match gives every guest a rejoin ticket. */
  protected beginMatch(lineup: Lineup): void {
    const seat = this.mySeat;
    if (this.links.size === 0 || seat === null) return;
    this.inLobby = false;
    const host = this.role === NetRole.Host;
    if (host) this.room = { ...this.room, members: this.room.members.map((m) => ({ ...m, here: false })) };
    const guests = host ? [...seatSlots(lineup)].filter(([s]) => s !== HOST_SEAT && this.links.has(s)) : [];
    const net = new OnlineMatchNet(this.role, (m) => this.links.broadcast(m), lineupFighters(lineup), new Map(guests), this.links.anyAway());
    this.net = net;
    this.lineup = lineup;
    if (host && this.room.mode !== OnlineMode.Duel) {
      for (const [s] of guests) this.links.sendTo(s, { kind: MsgKind.Ticket, token: this.tickets.issue(s) });
    }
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
    this.hidden = hidden;
    if (this.role === NetRole.Host) this.relayHold();
    else this.links.broadcast({ kind: MsgKind.Away, away: hidden });
  }

  /** Tells the room and closes every connection and the hosted room, without changing screens (used when the page closes). */
  disconnect(): void {
    this.closeAll(true);
  }

  /** Closes every connection and the hosted room; tellRoom false skips the Leave, so a dropped guest can still rejoin. */
  protected closeAll(tellRoom: boolean): void {
    this.attempt += 1;
    if (this.pulse !== null) clearInterval(this.pulse);
    this.pulse = null;
    this.offered = null;
    if (tellRoom) this.links.broadcast({ kind: MsgKind.Leave });
    for (const seat of this.links.seats()) this.links.remove(seat)?.close();
    this.hosted?.close();
    this.hosted = null;
    this.code = null;
    this.peerId = null;
    this.net = null;
    this.lineup = null;
    this.tickets.clear();
    this.holdSent.clear();
    this.hidden = false;
    this.inLobby = false;
  }

  /** Ends any room or connection; message null returns to the title, otherwise the online menu shows it. */
  abstract leave(message: string | null): void;
}

/** Host: tells a newcomer the room cannot take it and closes the link. */
export function turnAway(conn: PeerConnection): void {
  conn.send({ kind: MsgKind.Full });
  conn.close();
}
