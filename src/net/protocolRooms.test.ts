/**
 * Tests for the room messages of the online protocol: seats, rosters, modes, group starts, withdrawals and full rooms.
 * Every new kind round-trips through JSON, and malformed ones (bad seats, unknown modes, wrong side counts or list sizes,
 * unknown fighters in a roster or lineup) throw NetProtocolError.
 * The protocol version is the room version, so a page from before rooms is turned away by its Hello.
 */
import { describe, expect, it } from 'vitest';
import { NetProtocolError } from '../core/errors';
import { MAX_TEAM_SIZE, MAX_TEAMS } from '../fight/fightConstants';
import { ArenaKind } from '../view/arenaKinds';
import { MAX_GUESTS, MsgKind, OnlineMode, parseMessage, PROTOCOL_VERSION, type NetMessage } from './protocol';

/** The first version with rooms; later versions keep every room message. */
const ROOMS_VERSION = 7;

function roundTrip(m: NetMessage): NetMessage {
  return parseMessage(JSON.parse(JSON.stringify(m)));
}

const TEAMS_START: NetMessage = {
  kind: MsgKind.StartGroup,
  teams: [[{ fighterId: 'goat', seat: 0 }, { fighterId: 'bull', seat: 2 }], [{ fighterId: 'pig', seat: 1 }, { fighterId: 'goat', seat: null }]],
  arena: ArenaKind.Museum,
  extras: true,
  seed: 7,
};

describe('room protocol', () => {
  it('is at least the rooms version', () => {
    expect(PROTOCOL_VERSION).toBeGreaterThanOrEqual(ROOMS_VERSION);
    expect(() => parseMessage({ kind: MsgKind.Hello, version: ROOMS_VERSION - 1 })).toThrow(NetProtocolError);
  });

  it('round-trips every room message', () => {
    const msgs: NetMessage[] = [
      { kind: MsgKind.Welcome, seat: 3 },
      { kind: MsgKind.Roster, members: [{ seat: 0, fighterId: 'goat', here: true }, { seat: 4, fighterId: null, here: false }] },
      { kind: MsgKind.Mode, mode: OnlineMode.Duel, sides: 2 },
      { kind: MsgKind.Mode, mode: OnlineMode.Teams, sides: 2 },
      { kind: MsgKind.Mode, mode: OnlineMode.Party, sides: 4 },
      TEAMS_START,
      { kind: MsgKind.StartGroup, teams: [[{ fighterId: 'goat', seat: 0 }], [{ fighterId: 'pig', seat: 1 }], [{ fighterId: 'bull', seat: null }]], arena: ArenaKind.Rooftop, extras: false, seed: 1 },
      { kind: MsgKind.Cancel },
      { kind: MsgKind.Full },
    ];
    for (const m of msgs) expect(roundTrip(m)).toEqual(m);
  });

  it('rejects malformed room messages', () => {
    const member = { seat: 0, fighterId: 'goat', here: true };
    const tooMany = Array.from({ length: MAX_GUESTS + 2 }, (_, seat) => ({ ...member, seat }));
    const cpu = { fighterId: 'goat', seat: null };
    const wideSide = Array.from({ length: MAX_TEAM_SIZE + 1 }, () => cpu);
    const manySides = Array.from({ length: MAX_TEAMS + 1 }, () => [cpu]);
    const bad: unknown[] = [
      { kind: MsgKind.Welcome },
      { kind: MsgKind.Welcome, seat: -1 },
      { kind: MsgKind.Welcome, seat: 1.5 },
      { kind: MsgKind.Welcome, seat: '1' },
      { kind: MsgKind.Roster },
      { kind: MsgKind.Roster, members: [] },
      { kind: MsgKind.Roster, members: tooMany },
      { kind: MsgKind.Roster, members: [{ ...member, fighterId: 'nobody' }] },
      { kind: MsgKind.Roster, members: [{ ...member, here: 'yes' }] },
      { kind: MsgKind.Roster, members: [null] },
      { kind: MsgKind.Roster, members: [[member]] },
      { kind: MsgKind.Mode, mode: 'chaos', sides: 2 },
      { kind: MsgKind.Mode, mode: OnlineMode.Party, sides: 5 },
      { kind: MsgKind.Mode, mode: OnlineMode.Party, sides: 1 },
      { kind: MsgKind.Mode, mode: OnlineMode.Party, sides: 3.5 },
      { kind: MsgKind.Mode, mode: OnlineMode.Teams },
      { ...TEAMS_START, teams: [] },
      { ...TEAMS_START, teams: [[{ fighterId: 'goat', seat: 0 }]] },
      { ...TEAMS_START, teams: [[], [{ fighterId: 'goat', seat: 0 }]] },
      { ...TEAMS_START, teams: [[{ fighterId: 'goat', seat: 0 }], [{ fighterId: 'nobody', seat: 1 }]] },
      { ...TEAMS_START, teams: [[{ fighterId: 'goat', seat: 0 }], [{ fighterId: 'pig', seat: -2 }]] },
      { ...TEAMS_START, teams: [[{ fighterId: 'goat', seat: 0 }], [{ fighterId: 'pig' }]] },
      { ...TEAMS_START, teams: 'teams' },
      { ...TEAMS_START, teams: [wideSide, [cpu]] },
      { ...TEAMS_START, teams: manySides },
      { ...TEAMS_START, arena: 'moon' },
      { ...TEAMS_START, seed: Number.POSITIVE_INFINITY },
    ];
    for (const b of bad) expect(() => parseMessage(b), JSON.stringify(b)).toThrow(NetProtocolError);
  });
});
