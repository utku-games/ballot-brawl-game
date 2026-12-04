/**
 * Builds the match plan for an online match from the host's start message, for any page in the room.
 * Every page builds the same sides, fighters, arena, items and seed; each marks its own fighter as Player 1, the other
 * humans' fighters as Player 2 and the rest as CPU fighters, which puts its own marker and HUD focus first.
 * It also checks a group start from the host (shape of a 2v2 or Party, unique seats, this page's seat present), maps
 * seats to fighter slots for routing controls, and names the winner for the result screen.
 */
import { Difficulty, DIFFICULTY_LEVEL } from '../ai/aiProfile';
import { NetProtocolError } from '../core/errors';
import type { TeamIndex } from '../fight/fightTypes';
import { slotIdFor } from '../fight/matchSetup';
import { PlayerId } from '../input/controlFrame';
import { HOST_SEAT, MsgKind, OnlineMode, type Lineup, type NetMessage, type StartInfo } from '../net/protocol';
import { fighterById } from '../roster/roster';
import { brawlCard, type ShareCard } from '../share/shareCards';
import { NetRole } from './matchNet';
import { PLAIN_FIGHT, type MatchPlan, type SlotPlan } from './matchPlan';
import { isValidLayout, TEAMS_SIZE, TWO_SIDES } from './onlineRoom';

/** CPU skill of free slots, and of a dropped guest's fighter for the rest of the match: the Normal difficulty. */
export const ONLINE_CPU_LEVEL = DIFFICULTY_LEVEL[Difficulty.Normal];
/** Any seat but the host's: a duel plan only needs to tell the host's page from the guest's. */
const DUEL_GUEST_SEAT = HOST_SEAT + 1;
const DRAW_TITLE = 'DRAW!';
const LEFT_TEAM_TITLE = 'LEFT TEAM WINS!';
const RIGHT_TEAM_TITLE = 'RIGHT TEAM WINS!';

/** The title and share card of a finished online match. */
export interface OnlineResult {
  title: string;
  card: ShareCard;
}

function slot(fighterId: string, player: PlayerId | null): SlotPlan {
  return { fighterId, player, cpuLevel: ONLINE_CPU_LEVEL, damageScale: 1, boss: false };
}

/** A duel's start message as a two-sided lineup: the host's fighter on the left, the guest's at guestSeat on the right. */
export function duelLineup(info: Readonly<StartInfo>, guestSeat: number): Lineup {
  return {
    teams: [[{ fighterId: info.hostFighter, seat: HOST_SEAT }], [{ fighterId: info.guestFighter, seat: guestSeat }]],
    arena: info.arena,
    extras: info.extras,
    seed: info.seed,
  };
}

/** The plan on the page holding mySeat: its own fighter is Player 1, other humans Player 2, free slots CPU. */
export function lineupPlan(lineup: Readonly<Lineup>, mySeat: number): MatchPlan {
  const player = (seat: number | null): PlayerId | null => (seat === null ? null : seat === mySeat ? PlayerId.One : PlayerId.Two);
  return {
    ...PLAIN_FIGHT,
    teams: lineup.teams.map((slots) => slots.map((s) => slot(s.fighterId, player(s.seat)))),
    arena: lineup.arena,
    seed: lineup.seed,
    extras: lineup.extras,
  };
}

/** The plan of a 1v1 duel for the host's or the guest's page. */
export function onlineMatchPlan(info: Readonly<StartInfo>, role: NetRole): MatchPlan {
  return lineupPlan(duelLineup(info, DUEL_GUEST_SEAT), role === NetRole.Host ? HOST_SEAT : DUEL_GUEST_SEAT);
}

/** The host's start offer for a lineup: a Start for a 1v1 duel, so duels keep their message, and a StartGroup otherwise. */
export function startMessage(lineup: Readonly<Lineup>): NetMessage {
  const [left, right] = lineup.teams;
  const duel = lineup.teams.length === TWO_SIDES && left.length === 1 && right.length === 1;
  if (!duel) return { kind: MsgKind.StartGroup, teams: lineup.teams, arena: lineup.arena, extras: lineup.extras, seed: lineup.seed };
  return { kind: MsgKind.Start, hostFighter: left[0].fighterId, guestFighter: right[0].fighterId, arena: lineup.arena, extras: lineup.extras, seed: lineup.seed };
}

/** The lineup's fighter ids in slot order, which every streamed state must match. */
export function lineupFighters(lineup: Readonly<Lineup>): string[] {
  return lineup.teams.flat().map((s) => s.fighterId);
}

/** Each human seat's fighter slot id. */
export function seatSlots(lineup: Readonly<Lineup>): Map<number, string> {
  const out = new Map<number, string>();
  lineup.teams.forEach((slots, team) => slots.forEach((s, index) => {
    if (s.seat !== null) out.set(s.seat, slotIdFor(team as TeamIndex, index));
  }));
  return out;
}

/** The mode a group lineup's shape stands for (two sides of two, or a Party), or null for any other shape. */
function groupModeOf(lineup: Readonly<Lineup>): OnlineMode | null {
  const sizes = lineup.teams.map((t) => t.length);
  if (sizes.length === TWO_SIDES && sizes.every((n) => n === TEAMS_SIZE)) return OnlineMode.Teams;
  if (isValidLayout(OnlineMode.Party, sizes.length) && sizes.every((n) => n === 1)) return OnlineMode.Party;
  return null;
}

/** Returns a group start from the host when it is a 2v2 or Party with unique seats including mySeat; else NetProtocolError. */
export function checkLineup(lineup: Readonly<Lineup>, mySeat: number | null): Lineup {
  if (groupModeOf(lineup) === null) throw new NetProtocolError('Bad start: not a 2v2 or Party layout');
  const seats = lineup.teams.flat().flatMap((s) => (s.seat === null ? [] : [s.seat]));
  if (new Set(seats).size !== seats.length) throw new NetProtocolError('Bad start: a seat plays two fighters');
  if (mySeat === null || !seats.includes(mySeat)) throw new NetProtocolError('Bad start: this player has no fighter');
  return lineup;
}

/** The result of a finished match: the winner's name (one-fighter sides) or side (2v2), or a draw, and the share card. */
export function lineupResult(lineup: Readonly<Lineup>, winner: TeamIndex | null): OnlineResult {
  const winners = winner === null ? [] : lineup.teams[winner].map((s) => s.fighterId);
  const party = lineup.teams.length > TWO_SIDES;
  const card = brawlCard(lineupFighters(lineup), winners, party);
  if (winner === null) return { title: DRAW_TITLE, card };
  if (winners.length === 1) return { title: `${fighterById(winners[0]).name.toUpperCase()} WINS!`, card };
  return { title: winner === 0 ? LEFT_TEAM_TITLE : RIGHT_TEAM_TITLE, card };
}
