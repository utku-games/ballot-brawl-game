/**
 * Pure crowd motion: where a spectator's body and head sit at a moment, how the body sways and leans, which way the head turns and whether the arms are up,
 * from their seat, look, the crowd's excitement and the point the fight is at.
 * Everyone idles with a small bob and sway on their own phase and keeps half an eye on the fight; a big hit excites the crowd so calm spectators bounce,
 * cheering ones jump, people throw their arms up one after another, lean in and every head follows the fighters.
 * Habitual cheerers rest their arms on their own slow cycle while the crowd is calm, so a row of them never holds one pose in step.
 * A calm crowd is never still: now and then each person gives a short cheer of their own (crowdBursts.ts), so a few people react at any moment.
 * Seated people also keep their own posture (seatedPosture.ts) and rise off the bench on big hits; the excitement fades over a couple of seconds and is clamped between 0 and 1.
 */
import type { Seat } from './crowdLayout';
import { burstArmsUp, burstLevel } from './crowdBursts';
import { seatedOffset, type SeatedOffset } from './seatedPosture';

/** A point on the arena floor the crowd watches (the middle of the fight), in the crowd's own coordinates. */
export interface FloorFocus {
  x: number;
  z: number;
}

/** Neck base above the seat (seated) or the floor (standing) for an average-height spectator, meters (the kit's). */
export const SEATED_NECK = 0.52;
export const STANDING_NECK = 1.42;
/** Seated people sit toward the back of the bench, meters. */
export const SIT_BACK = 0.12;
/** Idle bob height and rate, and the extra lift at full excitement for calm and cheering spectators. */
export const IDLE_BOB = 0.018;
const BOB_RATE = 2.2;
const EXCITED_RATE = 9;
const CALM_LIFT = 0.04;
const CHEER_LIFT = 0.14;
/** Idle head turn: how far either way a spectator looks around, radians, and how fast. */
export const LOOK_AMOUNT = 0.35;
const LOOK_RATE = 0.45;
/** A second, faster wave on the head turn, so no two heads sweep in step. */
const LOOK_WOBBLE = 0.3;
const LOOK_WOBBLE_RATE = 1.3;
/** Share of the head turn that follows the fight while the crowd is calm; excitement raises it to all of it. */
export const WATCH_SHARE = 0.68;
/** Largest head turn toward the fight on top of the body's own turn, radians, so nobody looks over a shoulder. */
export const MAX_WATCH_TURN = 0.8;
/** Idle sideways sway of the upper body, radians, and its rate, so people shift their weight instead of standing drilled. */
export const SWAY_ROLL = 0.05;
const SWAY_RATE = 0.9;
const SWAY_PHASE = 1.3;
/** Forward lean toward the fight at full excitement, radians, between half and all of it per person. */
export const EXCITED_PITCH = 0.14;
const PITCH_MIN_SHARE = 0.5;
/** Calm spectators throw their arms up once the excitement passes their own onset, between these levels. */
export const CHEER_ONSET_MIN = 0.25;
export const CHEER_ONSET_SPAN = 0.5;
/** Habitual cheerers drop their arms for a rest on their own slow cycle while the crowd is calm, so a row of them never
 * holds the same arms-up pose together: the cycle's rate (radians per second) and the share of it spent arms down. */
export const ARM_REST_RATE = 0.42;
export const ARM_REST_SHARE = 0.35;
/** Excitement at or above which habitual cheerers keep their arms up without resting. */
export const ARM_REST_UNTIL = 0.2;
const ARM_REST_SALT = 2.3;
/** Excitement lost per second. */
export const EXCITE_DECAY = 0.6;
const FULL_TURN = Math.PI * 2;
/** Standing onlookers keep no seated posture. */
const NO_OFFSET: SeatedOffset = { pitch: 0, roll: 0, lift: 0, sitBack: 0, chat: 0, turn: 0, rise: 0 };
/** Offset that decorrelates the per-person share from the bob phase it is read from. */
const PHASE_SALT = 0.618;

export interface SpectatorPose {
  x: number;
  y: number;
  z: number;
  /** Height of the neck's base above the body origin, meters, after the spectator's height scale. */
  neck: number;
  /** Head turn about the vertical axis on top of the body's, radians: an idle look around mixed with watching the fight. */
  headTurn: number;
  /** Sideways lean of the body, radians: the seat's own lean plus the idle sway. */
  roll: number;
  /** Forward lean of the body toward the fight, radians. */
  pitch: number;
  /** Extra body turn about the vertical axis on top of the seat's, radians (a seated chatter turning to a neighbour). */
  bodyTurn: number;
  /** True while the spectator has their arms up: always for cheerers, and for calm people once the crowd is excited enough. */
  cheering: boolean;
}

/** 0..1 from a phase, a stable per-person value independent of the bob. */
function share(phase: number): number {
  const v = (phase / FULL_TURN + PHASE_SALT) % 1;
  return v < 0 ? v + 1 : v;
}

/** True while habitual cheerer `seat` rests their arms at `time` with the crowd at `excitement`. */
export function armsResting(seat: Readonly<Seat>, time: number, excitement: number): boolean {
  if (excitement >= ARM_REST_UNTIL) return false;
  const cycle = share(time * ARM_REST_RATE + seat.look.phase * ARM_REST_SALT);
  return cycle < ARM_REST_SHARE;
}

/** The excitement at which spectator `seat` throws their arms up. */
export function cheerOnset(seat: Readonly<Seat>): number {
  return CHEER_ONSET_MIN + share(seat.look.phase) * CHEER_ONSET_SPAN;
}

/** Head turn that points spectator `seat` at `focus`, relative to their body's turn and clamped; 0 without a focus. */
export function watchTurn(seat: Readonly<Seat>, focus: Readonly<FloorFocus> | null): number {
  if (!focus) return 0;
  const raw = Math.atan2(focus.x - seat.x, focus.z - seat.z) - seat.look.turn;
  const wrapped = ((raw + Math.PI) % FULL_TURN + FULL_TURN) % FULL_TURN - Math.PI;
  return Math.max(-MAX_WATCH_TURN, Math.min(MAX_WATCH_TURN, wrapped));
}

/** The pose of one spectator at `time` with the crowd at `excitement` (0 calm, 1 wild) and the fight at `focus` (null: none). */
export function spectatorPose(seat: Readonly<Seat>, time: number, excitement: number, focus: Readonly<FloorFocus> | null): SpectatorPose {
  const look = seat.look;
  const own = Math.max(excitement, burstLevel(look.phase, time));
  const idle = Math.sin(time * BOB_RATE + look.phase) * IDLE_BOB;
  const hop = Math.max(0, Math.sin(time * EXCITED_RATE + look.phase)) * own * (look.cheer ? CHEER_LIFT : CALM_LIFT);
  const base = seat.standing ? STANDING_NECK : SEATED_NECK;
  const wander = (Math.sin(time * LOOK_RATE + look.phase * 1.7) + Math.sin(time * LOOK_WOBBLE_RATE + look.phase) * LOOK_WOBBLE) / (1 + LOOK_WOBBLE);
  const watch = WATCH_SHARE + (1 - WATCH_SHARE) * own;
  const sit = seat.standing ? NO_OFFSET : seatedOffset(look.phase, time, excitement);
  const headTurn = wander * LOOK_AMOUNT * (1 - watch) + (watchTurn(seat, focus) - sit.turn) * watch + sit.chat;
  const roll = seat.lean + Math.sin(time * SWAY_RATE + look.phase * SWAY_PHASE) * SWAY_ROLL + sit.roll;
  const pitch = EXCITED_PITCH * own * (PITCH_MIN_SHARE + (1 - PITCH_MIN_SHARE) * share(look.phase * SWAY_PHASE)) + sit.pitch;
  const cheering = (look.cheer && !armsResting(seat, time, excitement)) || excitement >= cheerOnset(seat) || sit.rise > 0 || burstArmsUp(look.phase, time);
  const z = seat.z - (seat.standing ? 0 : SIT_BACK + sit.sitBack);
  return { x: seat.x, y: seat.y + idle + hop + sit.lift, z, neck: base * look.height, headTurn, roll, pitch, bodyTurn: sit.turn, cheering };
}

/** The middle of the given fighters' floor positions, for the crowd to watch; null when there are none. */
export function fightFocus(points: readonly Readonly<FloorFocus>[]): FloorFocus | null {
  if (points.length === 0) return null;
  const sum = points.reduce((acc, p) => ({ x: acc.x + p.x, z: acc.z + p.z }), { x: 0, z: 0 });
  return { x: sum.x / points.length, z: sum.z / points.length };
}

/** Excitement after `dt` seconds of fading, raised by `boost` (clamped to 0..1). */
export function nextExcitement(level: number, dt: number, boost: number): number {
  return Math.min(1, Math.max(0, level - EXCITE_DECAY * dt) + boost);
}
