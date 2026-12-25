/**
 * The open links of one page, keyed by seat: the host keeps one per guest, a guest keeps one to the host.
 * Each link carries its own keep-alive clock and away flag, so broadcasts reach every connected seat, a silent seat is
 * reported on its own and the others play on.
 * Pure: links are anything with a send method and times are passed in, so the bookkeeping is tested without a network.
 */
import { Liveness } from './liveness';
import { MsgKind, type NetMessage } from './protocol';

/** Anything that can carry a message to one other page. */
export interface Sender {
  send(m: Readonly<NetMessage>): void;
}

interface Entry<L> {
  link: L;
  liveness: Liveness;
  away: boolean;
}

export class LinkSet<L extends Sender> {
  private readonly entries = new Map<number, Entry<L>>();

  /** Adds the link for seat, heard at now. */
  add(seat: number, link: L, now: number): void {
    this.entries.set(seat, { link, liveness: new Liveness(now), away: false });
  }

  /** Removes seat's link and returns it, or null when the seat had none. */
  remove(seat: number): L | null {
    const entry = this.entries.get(seat);
    this.entries.delete(seat);
    return entry?.link ?? null;
  }

  has(seat: number): boolean {
    return this.entries.has(seat);
  }

  /** Connected seats in the order they were added. */
  seats(): number[] {
    return [...this.entries.keys()];
  }

  get size(): number {
    return this.entries.size;
  }

  /** Sends m to every connected seat. */
  broadcast(m: Readonly<NetMessage>): void {
    for (const entry of this.entries.values()) entry.link.send(m);
  }

  /** Sends m to one seat; nothing happens when it is not connected. */
  sendTo(seat: number, m: Readonly<NetMessage>): void {
    this.entries.get(seat)?.link.send(m);
  }

  /** Records that seat said something at now. */
  heard(seat: number, now: number): void {
    this.entries.get(seat)?.liveness.heard(now);
  }

  /** Records that seat's page was hidden (true) or came back (false). */
  setAway(seat: number, away: boolean): void {
    const entry = this.entries.get(seat);
    if (!entry) return;
    entry.away = away;
    entry.liveness.setPeerAway(away);
  }

  /** True while seat's page is hidden. */
  isAway(seat: number): boolean {
    return this.entries.get(seat)?.away ?? false;
  }

  /** True while any connected seat's page is hidden. */
  anyAway(): boolean {
    return [...this.entries.values()].some((e) => e.away);
  }

  /** This page became visible again: every silence clock starts afresh. */
  resumed(now: number): void {
    for (const entry of this.entries.values()) entry.liveness.resumed(now);
  }

  /** The periodic check: pings every seat that is due one and returns the seats silent for too long. */
  pulse(now: number): number[] {
    const lost: number[] = [];
    for (const [seat, entry] of this.entries) {
      entry.liveness.checked(now);
      if (entry.liveness.lost(now)) lost.push(seat);
      else if (entry.liveness.pingDue(now)) entry.link.send({ kind: MsgKind.Ping });
    }
    return lost;
  }
}
