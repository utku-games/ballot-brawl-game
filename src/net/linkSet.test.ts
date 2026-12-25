/**
 * Tests for the per-seat link set: broadcasts reach exactly the connected seats, and a removed seat gets nothing more.
 * Each seat has its own keep-alive clock, so one silent guest is reported alone while the others keep their links.
 * Away flags are per seat and anyAway reports whether the host should hold the fight.
 */
import { describe, expect, it } from 'vitest';
import { LOST_AFTER_MS, PING_EVERY_MS } from './liveness';
import { LinkSet, type Sender } from './linkSet';
import { MsgKind, type NetMessage } from './protocol';

class FakeLink implements Sender {
  readonly sent: NetMessage[] = [];

  send(m: Readonly<NetMessage>): void {
    this.sent.push(m);
  }
}

const SEATS = [1, 2, 3] as const;

function threeGuests(now: number): { set: LinkSet<FakeLink>; links: FakeLink[] } {
  const set = new LinkSet<FakeLink>();
  const links = SEATS.map(() => new FakeLink());
  SEATS.forEach((seat, i) => set.add(seat, links[i], now));
  return { set, links };
}

describe('link set', () => {
  it('broadcasts to every connected seat and stops sending to a removed one', () => {
    const { set, links } = threeGuests(0);
    set.broadcast({ kind: MsgKind.Cancel });
    expect(links.map((l) => l.sent.length)).toEqual([1, 1, 1]);
    expect(set.remove(2)).toBe(links[1]);
    set.broadcast({ kind: MsgKind.Leave });
    expect(links.map((l) => l.sent.length)).toEqual([2, 1, 2]);
    expect(set.seats()).toEqual([1, 3]);
    expect(set.size).toBe(2);
    expect(set.remove(2)).toBeNull();
  });

  it('sends to one seat only', () => {
    const { set, links } = threeGuests(0);
    set.sendTo(3, { kind: MsgKind.Welcome, seat: 3 });
    set.sendTo(9, { kind: MsgKind.Full });
    expect(links.map((l) => l.sent)).toEqual([[], [], [{ kind: MsgKind.Welcome, seat: 3 }]]);
  });

  it('pings every seat once per interval', () => {
    const { set, links } = threeGuests(0);
    expect(set.pulse(PING_EVERY_MS - 1)).toEqual([]);
    expect(links.every((l) => l.sent.length === 0)).toBe(true);
    expect(set.pulse(PING_EVERY_MS)).toEqual([]);
    expect(links.every((l) => l.sent.length === 1 && l.sent[0].kind === MsgKind.Ping)).toBe(true);
  });

  it('reports only the silent seat as lost', () => {
    const { set } = threeGuests(0);
    const late = LOST_AFTER_MS - PING_EVERY_MS;
    for (let t = PING_EVERY_MS; t < late; t += PING_EVERY_MS) set.pulse(t);
    set.heard(1, late);
    set.heard(3, late);
    expect(set.pulse(LOST_AFTER_MS)).toEqual([2]);
  });

  it('tracks away seats and gives them the longer limit', () => {
    const { set } = threeGuests(0);
    expect(set.anyAway()).toBe(false);
    set.setAway(2, true);
    set.setAway(7, true);
    expect(set.anyAway()).toBe(true);
    expect(set.isAway(2)).toBe(true);
    expect(set.isAway(1)).toBe(false);
    expect(set.isAway(7)).toBe(false);
    for (let t = PING_EVERY_MS; t <= LOST_AFTER_MS; t += PING_EVERY_MS) {
      set.heard(1, t);
      set.heard(3, t);
      expect(set.pulse(t)).toEqual([]);
    }
    set.setAway(2, false);
    expect(set.anyAway()).toBe(false);
    expect(set.pulse(LOST_AFTER_MS + PING_EVERY_MS)).toEqual([2]);
  });

  it('ignores news about seats it does not hold', () => {
    const set = new LinkSet<FakeLink>();
    set.heard(4, 0);
    expect(set.has(4)).toBe(false);
    expect(set.pulse(LOST_AFTER_MS)).toEqual([]);
  });
});
