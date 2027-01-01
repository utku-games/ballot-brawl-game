/**
 * Pure calm-crowd bursts: while nothing big happens, each spectator now and then gives a short cheer of their own (a little hop, a lean in,
 * arms up, eyes on the fight) on a personal slow cycle, so a quiet stand keeps a few people reacting at any moment instead of idling in place.
 * The burst is a per-person excitement level that rises and falls smoothly over BURST_LENGTH seconds; crowdMotion.ts takes the larger of it and the crowd's.
 * Every value comes from the spectator's stable phase, so the same seat always bursts on the same schedule and neighbours never burst in step.
 */

/** Shortest and added spread of a spectator's burst period, seconds: each person's cycle lies between BURST_PERIOD and BURST_PERIOD + BURST_SPREAD. */
export const BURST_PERIOD = 12;
export const BURST_SPREAD = 8;
/** How long one burst lasts, seconds. */
export const BURST_LENGTH = 1.8;
/** Peak personal excitement of a burst: enough to hop, lean in and raise the arms, well below a big hit's. */
export const BURST_LEVEL = 0.45;
/** Envelope share above which a bursting spectator has their arms up. */
export const BURST_ARMS = 0.35;
/** Constants of the classic sine hash that spreads nearby phases far apart. */
const HASH_SCALE = 12.9898;
const HASH_SPREAD = 43758.5453;
/** Salts that decorrelate the period and the start offset from each other and from the bob phase. */
const PERIOD_SALT = 0.381;
const OFFSET_SALT = 0.727;

/** A stable 0..1 value from a phase and a salt. */
function unit(phase: number, salt: number): number {
  const v = Math.sin(phase * HASH_SCALE + salt) * HASH_SPREAD;
  return v - Math.floor(v);
}

/** The burst envelope (0 outside a burst, rising to 1 mid-burst and back) of the spectator with look phase `phase` at `time`. */
export function burstEnvelope(phase: number, time: number): number {
  const period = BURST_PERIOD + unit(phase, PERIOD_SALT) * BURST_SPREAD;
  const local = ((time + unit(phase, OFFSET_SALT) * period) % period + period) % period;
  if (local >= BURST_LENGTH) return 0;
  return Math.sin((local / BURST_LENGTH) * Math.PI);
}

/** The spectator's own excitement from a burst at `time`, 0..BURST_LEVEL. */
export function burstLevel(phase: number, time: number): number {
  return burstEnvelope(phase, time) * BURST_LEVEL;
}

/** True while the spectator's burst has their arms up. */
export function burstArmsUp(phase: number, time: number): boolean {
  return burstEnvelope(phase, time) > BURST_ARMS;
}
