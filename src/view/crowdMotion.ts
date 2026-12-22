/**
 * Pure crowd motion: where a spectator's body and head sit at a moment, from their seat, look and the crowd's excitement.
 * Everyone idles with a small bob on their own phase, and a big hit excites the crowd so calm spectators bounce and cheering ones jump.
 * The excitement fades over a couple of seconds and is clamped between 0 and 1.
 */
import type { Seat } from './crowdLayout';

/** Neck base above the seat (seated) or the floor (standing) for an average-height spectator, meters (the kit's). */
export const SEATED_NECK = 0.52;
export const STANDING_NECK = 1.42;
/** Seated people sit toward the back of the bench, meters. */
export const SIT_BACK = 0.12;
/** Idle bob height and rate, and the extra lift at full excitement for calm and cheering spectators. */
const IDLE_BOB = 0.012;
const BOB_RATE = 2.2;
const EXCITED_RATE = 9;
const CALM_LIFT = 0.04;
const CHEER_LIFT = 0.14;
/** Excitement lost per second. */
export const EXCITE_DECAY = 0.6;

export interface SpectatorPose {
  x: number;
  y: number;
  z: number;
  /** Height of the neck's base above the body origin, meters, after the spectator's height scale. */
  neck: number;
}

/** The body origin and neck height of one spectator at `time` with the crowd at `excitement` (0 calm, 1 wild). */
export function spectatorPose(seat: Readonly<Seat>, time: number, excitement: number): SpectatorPose {
  const look = seat.look;
  const idle = Math.sin(time * BOB_RATE + look.phase) * IDLE_BOB;
  const hop = Math.max(0, Math.sin(time * EXCITED_RATE + look.phase)) * excitement * (look.cheer ? CHEER_LIFT : CALM_LIFT);
  const base = seat.standing ? STANDING_NECK : SEATED_NECK;
  return { x: seat.x, y: seat.y + idle + hop, z: seat.z - (seat.standing ? 0 : SIT_BACK), neck: base * look.height };
}

/** Excitement after `dt` seconds of fading, raised by `boost` (clamped to 0..1). */
export function nextExcitement(level: number, dt: number, boost: number): number {
  return Math.min(1, Math.max(0, level - EXCITE_DECAY * dt) + boost);
}
