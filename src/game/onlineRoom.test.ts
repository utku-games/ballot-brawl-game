/**
 * Tests for the online room rules: guests take seats in join order, a room is full at its mode's slot count (never more
 * than the host and three guests), and the host can only pick a mode that still seats everyone.
 * Lineups put each member's pick in their slot, fill free slots with distinct CPU fighters and keep the Party limits.
 * The drop rule closes a 1v1 room, frees the seat in a lobby and hands the fighter to the CPU mid-match.
 */
import { createRng } from '@utku/engine';
import { describe, expect, it } from 'vitest';
import { NetProtocolError } from '../core/errors';
import { HOST_SEAT, MAX_GUESTS, OnlineMode } from '../net/protocol';
import { PARTY_MAX_SIDES, PARTY_MIN_SIDES } from './brawlConfig';
import {
  canStart, capacity, checkLayout, DropEffect, dropEffect, isValidLayout, newRoom, roomLineup, seatGuest, seatOrder, setHere,
  setMode, setPick, TEAMS_SIZE, unseat, type RoomState,
} from './onlineRoom';

const SEED = 3;

function must(room: RoomState | null): RoomState {
  expect(room).not.toBeNull();
  return room as RoomState;
}

/** A room in mode with the host and the given guest seats, everyone picked and in the lobby. */
function filled(mode: OnlineMode, sides: number, guests: readonly number[]): RoomState {
  let room = must(setMode(newRoom(), mode, sides));
  for (const seat of guests) room = must(seatGuest(room, seat));
  const picks = ['goat', 'pig', 'bull', 'napoleon-bonaparte'];
  room.members.forEach((m, i) => { room = setPick(room, m.seat, picks[i]); });
  return room;
}

describe('online room seats', () => {
  it('starts as a 1v1 with only the host', () => {
    const room = newRoom();
    expect(room.mode).toBe(OnlineMode.Duel);
    expect(room.members).toEqual([{ seat: HOST_SEAT, fighterId: null, here: true }]);
    expect(capacity(room)).toBe(2);
  });

  it('seats guests in join order up to the mode limit', () => {
    let room = must(setMode(newRoom(), OnlineMode.Teams, 2));
    expect(capacity(room)).toBe(1 + MAX_GUESTS);
    for (const seat of [5, 2, 9]) room = must(seatGuest(room, seat));
    expect(room.members.map((m) => m.seat)).toEqual([HOST_SEAT, 5, 2, 9]);
    expect(seatGuest(room, 11)).toBeNull();
    expect(seatGuest(unseat(room, 2), 11)?.members.map((m) => m.seat)).toEqual([HOST_SEAT, 5, 9, 11]);
  });

  it('is full after one guest in a 1v1 and after two in a Party of three', () => {
    expect(seatGuest(must(seatGuest(newRoom(), 1)), 2)).toBeNull();
    let party = must(setMode(newRoom(), OnlineMode.Party, PARTY_MIN_SIDES));
    party = must(seatGuest(must(seatGuest(party, 1)), 2));
    expect(seatGuest(party, 3)).toBeNull();
  });

  it('never seats a seat twice', () => {
    expect(seatGuest(newRoom(), HOST_SEAT)).toBeNull();
  });

  it('takes slots index first, then side, so the first guest faces the host', () => {
    expect(seatOrder([TEAMS_SIZE, TEAMS_SIZE])).toEqual([{ team: 0, index: 0 }, { team: 1, index: 0 }, { team: 0, index: 1 }, { team: 1, index: 1 }]);
    expect(seatOrder([1, 1, 1])).toEqual([{ team: 0, index: 0 }, { team: 1, index: 0 }, { team: 2, index: 0 }]);
  });
});

describe('online room modes', () => {
  it('accepts only the Brawl and Party layouts', () => {
    expect(isValidLayout(OnlineMode.Duel, 2)).toBe(true);
    expect(isValidLayout(OnlineMode.Teams, 2)).toBe(true);
    expect(isValidLayout(OnlineMode.Teams, 3)).toBe(false);
    for (let n = PARTY_MIN_SIDES; n <= PARTY_MAX_SIDES; n += 1) expect(isValidLayout(OnlineMode.Party, n)).toBe(true);
    expect(isValidLayout(OnlineMode.Party, PARTY_MIN_SIDES - 1)).toBe(false);
    expect(isValidLayout(OnlineMode.Party, PARTY_MAX_SIDES + 1)).toBe(false);
    expect(() => checkLayout(OnlineMode.Duel, 4)).toThrow(NetProtocolError);
    expect(() => checkLayout(OnlineMode.Party, 3)).not.toThrow();
  });

  it('refuses a mode that cannot seat everyone already in the room', () => {
    const four = filled(OnlineMode.Teams, 2, [1, 2, 3]);
    expect(setMode(four, OnlineMode.Duel, 2)).toBeNull();
    expect(setMode(four, OnlineMode.Party, PARTY_MIN_SIDES)).toBeNull();
    expect(setMode(four, OnlineMode.Party, PARTY_MAX_SIDES)?.mode).toBe(OnlineMode.Party);
    expect(setMode(newRoom(), OnlineMode.Party, PARTY_MAX_SIDES + 1)).toBeNull();
  });

  it('starts only with a guest, every pick made and everyone in the lobby', () => {
    expect(canStart(setPick(newRoom(), HOST_SEAT, 'goat'))).toBe(false);
    const room = filled(OnlineMode.Party, PARTY_MIN_SIDES, [1, 2]);
    expect(canStart(room)).toBe(true);
    expect(canStart(setHere(room, 2, false))).toBe(false);
    const bigger = must(setMode(room, OnlineMode.Party, PARTY_MAX_SIDES));
    expect(canStart(must(seatGuest(bigger, 3)))).toBe(false);
  });
});

describe('online room lineups', () => {
  it('puts members on their slots and CPU fighters on the rest, all distinct', () => {
    const lineup = roomLineup(filled(OnlineMode.Teams, 2, [4, 6]), createRng(SEED));
    expect(lineup.teams.map((t) => t.map((s) => s.seat))).toEqual([[HOST_SEAT, 6], [4, null]]);
    expect(lineup.teams.map((t) => t.map((s) => s.fighterId)).flat().slice(0, 3)).toEqual(['goat', 'bull', 'pig']);
    const ids = lineup.teams.flat().map((s) => s.fighterId);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('builds a Party with one fighter per side and the room settings', () => {
    let room = filled(OnlineMode.Party, PARTY_MAX_SIDES, [1]);
    room = { ...room, extras: false };
    const lineup = roomLineup(room, createRng(SEED));
    expect(lineup.teams).toHaveLength(PARTY_MAX_SIDES);
    expect(lineup.teams.every((t) => t.length === 1)).toBe(true);
    expect(lineup.teams.map((t) => t[0].seat)).toEqual([HOST_SEAT, 1, null, null]);
    expect([lineup.arena, lineup.extras]).toEqual([room.arena, false]);
  });

  it('builds a 1v1 from the two picks', () => {
    const lineup = roomLineup(filled(OnlineMode.Duel, 2, [1]), createRng(SEED));
    expect(lineup.teams).toEqual([[{ fighterId: 'goat', seat: HOST_SEAT }], [{ fighterId: 'pig', seat: 1 }]]);
  });
});

describe('online drop rule', () => {
  it('closes a 1v1, frees a lobby seat and hands a fighter to the CPU mid-match', () => {
    expect(dropEffect(OnlineMode.Duel, false)).toBe(DropEffect.EndRoom);
    expect(dropEffect(OnlineMode.Duel, true)).toBe(DropEffect.EndRoom);
    expect(dropEffect(OnlineMode.Teams, false)).toBe(DropEffect.FreeSeat);
    expect(dropEffect(OnlineMode.Teams, true)).toBe(DropEffect.CpuTakesOver);
    expect(dropEffect(OnlineMode.Party, true)).toBe(DropEffect.CpuTakesOver);
  });
});
