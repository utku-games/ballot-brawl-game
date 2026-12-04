/**
 * The rules of an online room as pure data: the mode (1v1, 2v2 or a Party of three or four sides), the arena and items,
 * who is in the room in join order with their picks and presence, and which fighter slot each person takes.
 * Seats take the slots in join order, slot index first and then side, so the first guest always faces the host; a room
 * is full when every slot (at most the host and three guests) is taken, and the host can only pick a mode that still
 * seats everyone. Mode layouts come from the Brawl and Party setups in brawlConfig, so the mode rules live in one place.
 */
import type { Rng } from '@utku/engine';
import { NetProtocolError } from '../core/errors';
import type { TeamIndex } from '../fight/fightTypes';
import { slotIdFor } from '../fight/matchSetup';
import { HOST_SEAT, MAX_GUESTS, OnlineMode, type Lineup, type RosterMember } from '../net/protocol';
import { ArenaKind } from '../view/arenaKinds';
import {
  defaultBrawl, defaultParty, PARTY_MAX_SIDES, PARTY_MIN_SIDES, setFighter, setPartySides, setTeamSize, toMatchPlan, type BrawlConfig,
} from './brawlConfig';

/** Fighters per side in a Teams room (2v2). */
export const TEAMS_SIZE = 2;
/** Sides in a Duel or Teams room. */
export const TWO_SIDES = 2;
/** The arena a new room starts on. */
export const DEFAULT_ROOM_ARENA = ArenaKind.Parliament;
/** Items and hazards are on in a new room, as in local Brawl and Party. */
export const DEFAULT_ROOM_EXTRAS = true;
/** Everyone a room can hold: the host and its guests. */
const MAX_MEMBERS = 1 + MAX_GUESTS;
/** People needed to start: the host and at least one guest. */
export const MIN_MEMBERS = 2;

/** One fighter slot: its side and its index on that side. */
export interface SlotRef {
  team: number;
  index: number;
}

/** A room's settings and members; members are in join order with the host first. */
export interface RoomState {
  mode: OnlineMode;
  /** Number of sides: 2 for Duel and Teams, 3 or 4 for a Party. */
  sides: number;
  arena: ArenaKind;
  extras: boolean;
  members: RosterMember[];
}

/** What happens when a guest's connection ends. */
export enum DropEffect {
  /** A 1v1 room closes for the host, as it always has. */
  EndRoom = 'end-room',
  /** In the lobby the guest's seat frees up for someone else. */
  FreeSeat = 'free-seat',
  /** Mid-match the guest's fighter is handed to the CPU and the match goes on for everyone else. */
  CpuTakesOver = 'cpu-takes-over',
}

/** A fresh room: a 1v1 duel with only the host, who has not picked yet and is on the lobby screen. */
export function newRoom(): RoomState {
  return {
    mode: OnlineMode.Duel,
    sides: TWO_SIDES,
    arena: DEFAULT_ROOM_ARENA,
    extras: DEFAULT_ROOM_EXTRAS,
    members: [{ seat: HOST_SEAT, fighterId: null, here: true }],
  };
}

/** True when sides fits mode: two for Duel and Teams, within the Party limits for a Party. */
export function isValidLayout(mode: OnlineMode, sides: number): boolean {
  if (mode !== OnlineMode.Party) return sides === TWO_SIDES;
  return Number.isInteger(sides) && sides >= PARTY_MIN_SIDES && sides <= PARTY_MAX_SIDES;
}

/** Throws NetProtocolError when a host announced a mode and side count that do not fit together. */
export function checkLayout(mode: OnlineMode, sides: number): void {
  if (!isValidLayout(mode, sides)) throw new NetProtocolError(`Bad room layout: ${mode} with ${sides} sides`);
}

/** The local Brawl or Party setup a room stands for, with every slot still a Random CPU fighter. */
export function roomConfig(room: Readonly<RoomState>): BrawlConfig {
  const base = { ...defaultBrawl(room.arena), extras: room.extras };
  if (room.mode === OnlineMode.Teams) return setTeamSize(setTeamSize(base, 0, TEAMS_SIZE), 1, TEAMS_SIZE);
  if (room.mode === OnlineMode.Party) return setPartySides({ ...defaultParty(room.arena), extras: room.extras }, room.sides);
  return base;
}

/** The slots people take, in join order: slot index first and then side, so the first guest faces the host. */
export function seatOrder(teamSizes: readonly number[]): SlotRef[] {
  const out: SlotRef[] = [];
  const deepest = Math.max(...teamSizes);
  for (let index = 0; index < deepest; index += 1) {
    teamSizes.forEach((size, team) => {
      if (index < size) out.push({ team, index });
    });
  }
  return out;
}

/** How many people a room seats: one per slot, and never more than the host and its guests. */
export function capacity(room: Readonly<RoomState>): number {
  return Math.min(MAX_MEMBERS, roomConfig(room).teams.flat().length);
}

/** Adds a guest at seat, or returns null when the room is full. */
export function seatGuest(room: Readonly<RoomState>, seat: number): RoomState | null {
  if (room.members.length >= capacity(room) || room.members.some((m) => m.seat === seat)) return null;
  return { ...room, members: [...room.members, { seat, fighterId: null, here: true }] };
}

/** Removes seat from the room; the people after it move up one place. */
export function unseat(room: Readonly<RoomState>, seat: number): RoomState {
  return { ...room, members: room.members.filter((m) => m.seat !== seat) };
}

function updateMember(room: Readonly<RoomState>, seat: number, change: Partial<RosterMember>): RoomState {
  return { ...room, members: room.members.map((m) => (m.seat === seat ? { ...m, ...change } : m)) };
}

/** Records seat's fighter pick. */
export function setPick(room: Readonly<RoomState>, seat: number, fighterId: string): RoomState {
  return updateMember(room, seat, { fighterId });
}

/** Records whether seat is on the lobby screen. */
export function setHere(room: Readonly<RoomState>, seat: number, here: boolean): RoomState {
  return updateMember(room, seat, { here });
}

/** Switches the room's mode, or returns null when the mode is invalid or cannot seat everyone already in the room. */
export function setMode(room: Readonly<RoomState>, mode: OnlineMode, sides: number): RoomState | null {
  if (!isValidLayout(mode, sides)) return null;
  const next = { ...room, mode, sides };
  return room.members.length <= capacity(next) ? next : null;
}

/** True when the host may start: at least one guest, and everyone has picked and is on the lobby screen. */
export function canStart(room: Readonly<RoomState>): boolean {
  return room.members.length >= MIN_MEMBERS && room.members.every((m) => m.fighterId !== null && m.here);
}

/** What a guest's dropped connection does to the room, given whether a match is running. */
export function dropEffect(mode: OnlineMode, inMatch: boolean): DropEffect {
  if (mode === OnlineMode.Duel) return DropEffect.EndRoom;
  return inMatch ? DropEffect.CpuTakesOver : DropEffect.FreeSeat;
}

/**
 * The match the host offers: each member's pick in their slot, free slots as CPU fighters with distinct Random picks
 * resolved through brawlConfig, and a fresh seed. A member without a pick gets a Random fighter too, though the host
 * only offers a match once canStart holds.
 */
export function roomLineup(room: Readonly<RoomState>, rng: Rng): Lineup {
  let config = roomConfig(room);
  const order = seatOrder(config.teams.map((t) => t.length));
  const seats = new Map<string, number>();
  room.members.forEach((m, i) => {
    const at = order[i];
    if (!at) return;
    if (m.fighterId !== null) config = setFighter(config, at.team, at.index, m.fighterId);
    seats.set(slotIdFor(at.team as TeamIndex, at.index), m.seat);
  });
  const plan = toMatchPlan(config, rng);
  const teams = plan.teams.map((slots, team) => slots.map((s, index) => ({
    fighterId: s.fighterId,
    seat: seats.get(slotIdFor(team as TeamIndex, index)) ?? null,
  })));
  return { teams, arena: room.arena, extras: room.extras, seed: plan.seed };
}
