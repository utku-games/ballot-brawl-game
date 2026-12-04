/**
 * Tests for group online plans: every page builds the same match from a lineup, marking its own fighter Player 1, the
 * other humans Player 2 and free slots as CPU fighters at the Normal level.
 * Group starts from the host are checked (2v2 or Party shape, unique seats, this page's seat present), a duel keeps
 * its Start message, and seats map to the fighter slots their controls drive.
 * Results name a single winner, a winning side or a draw.
 */
import { describe, expect, it } from 'vitest';
import { NetProtocolError } from '../core/errors';
import { PlayerId } from '../input/controlFrame';
import { HOST_SEAT, MsgKind, type Lineup } from '../net/protocol';
import { fighterById } from '../roster/roster';
import { brawlCard } from '../share/shareCards';
import { ArenaKind } from '../view/arenaKinds';
import { buildMatchSetup, cpuLevels, initialAssignment, playerSlotMap } from './matchPlan';
import { checkLineup, duelLineup, lineupFighters, lineupPlan, lineupResult, ONLINE_CPU_LEVEL, seatSlots, startMessage } from './onlinePlan';

const TEAMS: Lineup = {
  teams: [[{ fighterId: 'goat', seat: HOST_SEAT }, { fighterId: 'bull', seat: 2 }], [{ fighterId: 'pig', seat: 1 }, { fighterId: 'beyonce', seat: null }]],
  arena: ArenaKind.Museum,
  extras: true,
  seed: 5,
};
const PARTY: Lineup = {
  teams: [[{ fighterId: 'goat', seat: HOST_SEAT }], [{ fighterId: 'pig', seat: 3 }], [{ fighterId: 'bull', seat: null }]],
  arena: ArenaKind.Rooftop,
  extras: false,
  seed: 8,
};

describe('online lineup plans', () => {
  it('marks this page Player 1, other humans Player 2 and the rest CPU', () => {
    const plan = lineupPlan(TEAMS, 2);
    expect(plan.teams.map((t) => t.map((s) => s.player))).toEqual([[PlayerId.Two, PlayerId.One], [PlayerId.Two, null]]);
    expect(initialAssignment(plan).get(PlayerId.One)).toBe('t0s1');
    expect([...playerSlotMap(plan)]).toEqual([['t0s0', PlayerId.Two], ['t0s1', PlayerId.One], ['t1s0', PlayerId.Two]]);
    expect([...cpuLevels(plan).values()].every((level) => level === ONLINE_CPU_LEVEL)).toBe(true);
  });

  it('builds the same setup on every page', () => {
    const host = buildMatchSetup(lineupPlan(PARTY, HOST_SEAT));
    expect(buildMatchSetup(lineupPlan(PARTY, 3))).toEqual(host);
    expect(host.teams).toHaveLength(3);
    expect(lineupPlan(PARTY, 3).extras).toBe(false);
  });

  it('maps seats to their fighter slots', () => {
    expect([...seatSlots(TEAMS)]).toEqual([[HOST_SEAT, 't0s0'], [2, 't0s1'], [1, 't1s0']]);
    expect(lineupFighters(TEAMS)).toEqual(['goat', 'bull', 'pig', 'beyonce']);
  });

  it('keeps the duel start message for a 1v1 and sends a group start otherwise', () => {
    const duel = duelLineup({ hostFighter: 'goat', guestFighter: 'pig', arena: ArenaKind.Studio, extras: true, seed: 2 }, 4);
    expect(startMessage(duel)).toEqual({ kind: MsgKind.Start, hostFighter: 'goat', guestFighter: 'pig', arena: ArenaKind.Studio, extras: true, seed: 2 });
    expect(startMessage(TEAMS)).toEqual({ kind: MsgKind.StartGroup, ...TEAMS });
    expect(seatSlots(duel).get(4)).toBe('t1s0');
  });
});

describe('group start check', () => {
  it('accepts a 2v2 or Party that seats this page', () => {
    expect(checkLineup(TEAMS, 1)).toBe(TEAMS);
    expect(checkLineup(PARTY, 3)).toBe(PARTY);
  });

  it('rejects other shapes, shared seats and a start without this page', () => {
    const lopsided = { ...TEAMS, teams: [TEAMS.teams[0], [TEAMS.teams[1][0]]] };
    const twoOfOne = { ...PARTY, teams: PARTY.teams.slice(0, 2) };
    const shared = { ...PARTY, teams: [[{ fighterId: 'goat', seat: 3 }], ...PARTY.teams.slice(1)] };
    for (const [lineup, seat] of [[lopsided, 1], [twoOfOne, 3], [shared, 3], [PARTY, 1], [PARTY, null]] as const) {
      expect(() => checkLineup(lineup, seat)).toThrow(NetProtocolError);
    }
  });
});

describe('online results', () => {
  it('names a single winner, a winning side or a draw', () => {
    expect(lineupResult(PARTY, 1).title).toBe(`${fighterById('pig').name.toUpperCase()} WINS!`);
    expect(lineupResult(PARTY, 1).card.headline).toBe(brawlCard(lineupFighters(PARTY), ['pig'], true).headline);
    expect(lineupResult(TEAMS, 0).title).toBe('LEFT TEAM WINS!');
    expect(lineupResult(TEAMS, 1).title).toBe('RIGHT TEAM WINS!');
    expect(lineupResult(TEAMS, 1).card.winnerIds).toEqual(['pig', 'beyonce']);
    expect(lineupResult(PARTY, null).title).toBe('DRAW!');
  });
});
