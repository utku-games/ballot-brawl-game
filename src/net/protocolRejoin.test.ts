/**
 * Tests for the rejoin messages of the online protocol: the host's ticket, the guest's rejoin request and the resumed match.
 * Each round-trips through JSON, and malformed ones (bad or missing tokens, bad seats, a broken lineup) throw NetProtocolError.
 * The protocol version is the rejoin version, so a page without rejoin is turned away by its Hello.
 */
import { describe, expect, it } from 'vitest';
import { NetProtocolError } from '../core/errors';
import { ArenaKind } from '../view/arenaKinds';
import { MsgKind, parseMessage, PROTOCOL_VERSION, type NetMessage } from './protocol';

const REJOIN_VERSION = 8;
const TOKEN = 'abcDEF123xyz';

function roundTrip(m: NetMessage): NetMessage {
  return parseMessage(JSON.parse(JSON.stringify(m)));
}

const RESUME: NetMessage = {
  kind: MsgKind.Resume,
  teams: [[{ fighterId: 'goat', seat: 0 }, { fighterId: 'bull', seat: 2 }], [{ fighterId: 'pig', seat: 1 }, { fighterId: 'goat', seat: null }]],
  arena: ArenaKind.Museum,
  extras: false,
  seed: 11,
};

describe('rejoin protocol', () => {
  it('is the rejoin version', () => {
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(REJOIN_VERSION);
    expect(() => parseMessage({ kind: MsgKind.Hello, version: REJOIN_VERSION - 1 })).toThrow(NetProtocolError);
  });

  it('round-trips the rejoin messages', () => {
    const msgs: NetMessage[] = [
      { kind: MsgKind.Ticket, token: TOKEN },
      { kind: MsgKind.Rejoin, seat: 2, token: TOKEN },
      RESUME,
    ];
    for (const m of msgs) expect(roundTrip(m)).toEqual(m);
  });

  it('rejects malformed rejoin messages', () => {
    const bad = [
      { kind: MsgKind.Ticket },
      { kind: MsgKind.Ticket, token: 'short' },
      { kind: MsgKind.Ticket, token: 'has spaces!!' },
      { kind: MsgKind.Rejoin, seat: -1, token: TOKEN },
      { kind: MsgKind.Rejoin, seat: 1 },
      { kind: MsgKind.Resume, teams: [], arena: ArenaKind.Museum, extras: true, seed: 1 },
      { ...RESUME, arena: 'moon' },
    ];
    for (const m of bad) expect(() => parseMessage(m)).toThrow(NetProtocolError);
  });
});
