/**
 * Encodes a ReplayLog into the compact URL-safe text of a ?replay= link and decodes it back with full validation.
 * The payload is the format version, the plan, the tick count, the final state hash and, per slot, a small palette of
 * the controls it used followed by one varint per run (length times palette size plus palette index, so a short run
 * of a small palette takes one byte), sealed with a checksum and written as base64url.
 * Decoding turns every failure into ReplayError: TooLong past the link budget, Incompatible for another format version
 * or unknown content, and Corrupt for everything else, including unexpected exceptions.
 */
import { ReplayError, ReplayFailure } from '../../core/errors';
import { MATCH_TIME_TICKS } from '../../fight/fightConstants';
import { createMatch } from '../../fight/matchSetup';
import { buildMatchSetup } from '../matchPlan';
import { ByteReader, ByteWriter, fromBase64Url, toBase64Url, unseal } from './byteCodec';
import { readPlan, writePlan } from './planCodec';
import { REPLAY_FORMAT_VERSION, type ControlRun, type ReplayLog } from './replayTypes';
import { isSlotControl, type SlotControl } from './slotControl';

/**
 * Longest replay text a share link carries, in characters. Links stay well under the 8 KB request-line limit common to
 * web servers and CDNs; a typical 99-second one-on-one with steady play encodes to roughly 1 to 2 KB.
 */
export const MAX_REPLAY_CHARS = 6000;
/** Largest valid final state hash (32 bits). */
const MAX_HASH = 0xffffffff;

function corrupt(why: string): never {
  throw new ReplayError(ReplayFailure.Corrupt, `Replay data is damaged: ${why}`);
}

function writeSlot(w: ByteWriter, runs: readonly ControlRun[]): void {
  const palette = [...new Set(runs.map((r) => r.control))];
  w.varint(palette.length);
  for (const control of palette) w.varint(control);
  w.varint(runs.length);
  for (const run of runs) w.varint(run.length * palette.length + palette.indexOf(run.control));
}

function readSlot(r: ByteReader, ticks: number): ControlRun[] {
  const paletteSize = r.varint();
  if (paletteSize < 1 || paletteSize > ticks) corrupt('bad palette size');
  const palette: SlotControl[] = [];
  for (let i = 0; i < paletteSize; i += 1) {
    const control = r.varint();
    if (!isSlotControl(control)) corrupt('bad control');
    palette.push(control);
  }
  const count = r.varint();
  if (count < 1 || count > ticks) corrupt('bad run count');
  const runs: ControlRun[] = [];
  let total = 0;
  for (let i = 0; i < count; i += 1) {
    const packed = r.varint();
    const index = packed % paletteSize;
    const length = Math.floor(packed / paletteSize);
    if (length < 1) corrupt('bad run');
    total += length;
    if (total > ticks) corrupt('runs longer than the match');
    runs.push({ control: palette[index], length });
  }
  if (total !== ticks) corrupt('runs shorter than the match');
  return runs;
}

/** The ?replay= text of log. */
export function encodeReplay(log: Readonly<ReplayLog>): string {
  const w = new ByteWriter();
  w.varint(REPLAY_FORMAT_VERSION);
  writePlan(w, log.plan);
  w.varint(log.ticks);
  w.varint(log.finalHash);
  for (const runs of log.slots) writeSlot(w, runs);
  return toBase64Url(w.sealed());
}

/** The replay text of log when it fits in a share link, otherwise null. */
export function shareableReplay(log: Readonly<ReplayLog> | null): string | null {
  if (!log) return null;
  const text = encodeReplay(log);
  return text.length <= MAX_REPLAY_CHARS ? text : null;
}

/** Throws Incompatible unless plan builds a match in this version of the game. */
function checkPlayable(log: Readonly<ReplayLog>): void {
  try {
    createMatch(buildMatchSetup(log.plan));
  } catch (e) {
    const why = e instanceof Error ? e.message : 'unplayable';
    throw new ReplayError(ReplayFailure.Incompatible, `Replay plan cannot be played: ${why}`);
  }
}

function readLog(bytes: Uint8Array): ReplayLog {
  const r = new ByteReader(unseal(bytes));
  const version = r.varint();
  if (version !== REPLAY_FORMAT_VERSION) {
    throw new ReplayError(ReplayFailure.Incompatible, `Replay format ${version} is not ${REPLAY_FORMAT_VERSION}`);
  }
  const plan = readPlan(r);
  const ticks = r.varint();
  if (ticks < 1 || ticks > MATCH_TIME_TICKS) corrupt('tick count out of range');
  const finalHash = r.varint();
  if (finalHash > MAX_HASH) corrupt('bad final hash');
  const fighters = plan.teams.reduce((sum, team) => sum + team.length, 0);
  const slots = Array.from({ length: fighters }, () => readSlot(r, ticks));
  if (!r.finished) corrupt('trailing bytes');
  return { plan, ticks, slots, finalHash };
}

/** The ReplayLog in a ?replay= text; throws ReplayError for any text this game cannot play. */
export function decodeReplay(text: string): ReplayLog {
  if (text.length > MAX_REPLAY_CHARS) throw new ReplayError(ReplayFailure.TooLong, `Replay text has ${text.length} characters`);
  let log: ReplayLog;
  try {
    log = readLog(fromBase64Url(text));
  } catch (e) {
    if (e instanceof ReplayError) throw e;
    return corrupt(e instanceof Error ? e.message : 'unreadable');
  }
  checkPlayable(log);
  return log;
}
