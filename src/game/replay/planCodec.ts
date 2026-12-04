/**
 * Writes a match plan into replay bytes and reads it back: arena, twist, items, seed and every slot's fighter and control.
 * Arenas, twists and fighters are stored by their stable ids rather than list positions, so reordering the roster does
 * not change what an old link means; the banner is never stored.
 * Reading checks shapes and ranges (ReplayError Corrupt) and that every id exists in this game (ReplayError Incompatible).
 */
import { ReplayError, ReplayFailure } from '../../core/errors';
import { MAX_TEAM_SIZE, MAX_TEAMS, MIN_TEAMS } from '../../fight/fightConstants';
import { PlayerId } from '../../input/controlFrame';
import { ROSTER } from '../../roster/roster';
import { Twist } from '../../rivalry/rivalryTypes';
import { ArenaKind } from '../../view/arenaKinds';
import type { MatchPlan, SlotPlan } from '../matchPlan';
import type { ByteReader, ByteWriter } from './byteCodec';

/** Controller codes: index 0 is the CPU, then the local players. */
const PLAYER_CODES: readonly (PlayerId | null)[] = [null, PlayerId.One, PlayerId.Two];
/** Tags for a stored number: a whole number as a varint, anything else as a float. */
enum NumberTag {
  Whole = 0,
  Float = 1,
}
/** Longest id (fighter, arena or twist) a link may carry, in bytes. */
const MAX_ID_BYTES = 64;
/** CPU skill range of a slot. */
const MIN_CPU_LEVEL = 0;
const MAX_CPU_LEVEL = 1;

const ARENAS: ReadonlySet<string> = new Set(Object.values(ArenaKind));
const TWISTS: ReadonlySet<string> = new Set(Object.values(Twist));
const FIGHTERS: ReadonlySet<string> = new Set(ROSTER.map((f) => f.id));

function corrupt(why: string): never {
  throw new ReplayError(ReplayFailure.Corrupt, `Replay plan is damaged: ${why}`);
}

function incompatible(why: string): never {
  throw new ReplayError(ReplayFailure.Incompatible, `Replay plan does not fit this game: ${why}`);
}

function writeNumber(w: ByteWriter, value: number): void {
  if (Number.isSafeInteger(value) && value >= 0) {
    w.varint(NumberTag.Whole);
    w.varint(value);
  } else {
    w.varint(NumberTag.Float);
    w.float(value);
  }
}

function readNumber(r: ByteReader): number {
  const tag = r.varint();
  if (tag === NumberTag.Whole) return r.varint();
  if (tag === NumberTag.Float) return r.float();
  return corrupt('unknown number tag');
}

function writeSlot(w: ByteWriter, slot: Readonly<SlotPlan>): void {
  w.text(slot.fighterId);
  w.varint(PLAYER_CODES.indexOf(slot.player));
  writeNumber(w, slot.cpuLevel);
  writeNumber(w, slot.damageScale);
  w.flag(slot.boss);
}

function readSlot(r: ByteReader): SlotPlan {
  const fighterId = r.text(MAX_ID_BYTES);
  if (!FIGHTERS.has(fighterId)) incompatible(`unknown fighter ${fighterId}`);
  const code = r.varint();
  if (code >= PLAYER_CODES.length) corrupt('unknown controller');
  const cpuLevel = readNumber(r);
  if (!(cpuLevel >= MIN_CPU_LEVEL && cpuLevel <= MAX_CPU_LEVEL)) corrupt('CPU level out of range');
  const damageScale = readNumber(r);
  if (!Number.isFinite(damageScale) || damageScale <= 0) corrupt('damage scale out of range');
  return { fighterId, player: PLAYER_CODES[code], cpuLevel, damageScale, boss: r.flag() };
}

/** Writes plan (without its banner). */
export function writePlan(w: ByteWriter, plan: Readonly<MatchPlan>): void {
  w.text(plan.arena);
  w.text(plan.twist);
  w.flag(plan.extras);
  writeNumber(w, plan.seed);
  w.varint(plan.teams.length);
  for (const team of plan.teams) {
    w.varint(team.length);
    for (const slot of team) writeSlot(w, slot);
  }
}

function readTeams(r: ByteReader): SlotPlan[][] {
  const count = r.varint();
  if (count < MIN_TEAMS || count > MAX_TEAMS) corrupt('team count out of range');
  const teams: SlotPlan[][] = [];
  for (let t = 0; t < count; t += 1) {
    const size = r.varint();
    if (size < 1 || size > MAX_TEAM_SIZE) corrupt('team size out of range');
    teams.push(Array.from({ length: size }, () => readSlot(r)));
  }
  return teams;
}

/** Reads a plan written by writePlan; its banner is null. */
export function readPlan(r: ByteReader): MatchPlan {
  const arena = r.text(MAX_ID_BYTES);
  if (!ARENAS.has(arena)) incompatible(`unknown arena ${arena}`);
  const twist = r.text(MAX_ID_BYTES);
  if (!TWISTS.has(twist)) incompatible(`unknown twist ${twist}`);
  const extras = r.flag();
  const seed = readNumber(r);
  if (!Number.isFinite(seed)) corrupt('seed is not a number');
  return { teams: readTeams(r), arena: arena as ArenaKind, seed, banner: null, twist: twist as Twist, extras };
}
