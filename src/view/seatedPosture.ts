/**
 * Pure seated posture: how each person on a bench sits (upright, leaning back, elbows-on-knees forward, slouched to one side or turned to chat),
 * how their posture rocks while calm, and how far they rise off the bench when a big hit excites the crowd past their own onset.
 * Every choice comes from the spectator's stable phase, so the same seat always sits the same way and neighbours rise one after another.
 * It only moves and tilts the kit's existing seated bodies, so the crowd gains variety without new geometry or draw calls.
 */

/** How a seated spectator sits while the crowd is calm. */
export enum SeatedPosture {
  Upright = 'upright',
  LeanBack = 'lean-back',
  LeanIn = 'lean-in',
  Slouch = 'slouch',
  Chat = 'chat',
}

/** Postures in the order the per-person share picks them, with repeats where a posture should come up more often. */
export const POSTURES: readonly SeatedPosture[] = [
  SeatedPosture.Upright, SeatedPosture.LeanBack, SeatedPosture.LeanIn, SeatedPosture.Slouch, SeatedPosture.Chat, SeatedPosture.LeanIn,
];

/** One posture's offsets from sitting straight: forward lean (radians, positive toward the fight), how far back on the bench (meters),
 * how much lower the body sits (meters), sideways lean (radians, signed per person) and the amplitude of its calm rocking (radians). */
export interface PostureShape {
  pitch: number;
  sitBack: number;
  drop: number;
  roll: number;
  rock: number;
  /** Calm head turn toward a neighbour on top of the body's, radians, signed per person; 0 for everyone but chatters. */
  chat: number;
  /** Calm body turn about the vertical axis toward a neighbour, radians, signed per person. */
  turn: number;
}

export const POSTURE_SHAPES: Readonly<Record<SeatedPosture, PostureShape>> = {
  [SeatedPosture.Upright]: { pitch: 0, sitBack: 0, drop: 0, roll: 0, rock: 0.03, chat: 0, turn: 0 },
  [SeatedPosture.LeanBack]: { pitch: -0.3, sitBack: 0.08, drop: 0.03, roll: 0.04, rock: 0.02, chat: 0, turn: 0 },
  [SeatedPosture.LeanIn]: { pitch: 0.48, sitBack: -0.1, drop: 0, roll: 0, rock: 0.06, chat: 0, turn: 0 },
  [SeatedPosture.Slouch]: { pitch: -0.14, sitBack: 0.05, drop: 0.06, roll: 0.24, rock: 0.02, chat: 0, turn: 0.15 },
  [SeatedPosture.Chat]: { pitch: 0.12, sitBack: 0, drop: 0, roll: 0.03, rock: 0.04, chat: 0.6, turn: 0.35 },
};

/** Rate of the calm posture rock, radians per second. */
export const ROCK_RATE = 0.55;
/** A chatter's head swings between their neighbour and the fight at this rate, so conversations come and go. */
export const CHAT_RATE = 0.21;
/** Excitement at which a seated person starts to rise, between these levels per person. */
export const RISE_ONSET_MIN = 0.55;
export const RISE_ONSET_SPAN = 0.25;
/** Excitement above the onset over which the rise goes from sitting to fully up. */
export const RISE_RAMP = 0.2;
/** Fully up: lifted off the bench, leaning forward over the knees and moved toward the bench edge. */
export const RISE_LIFT = 0.24;
export const RISE_PITCH = 0.22;
export const RISE_FORWARD = 0.12;
const FULL_TURN = Math.PI * 2;
/** Salts that decorrelate each per-person choice from the others and from the bob phase. */
const POSTURE_SALT = 0.371;
const SIDE_SALT = 0.853;
const ONSET_SALT = 0.129;
const HALF = 0.5;

/** Seated pose offsets at a moment, added to the straight-seated pose. */
export interface SeatedOffset {
  pitch: number;
  roll: number;
  /** Extra height, meters (negative sinks into the bench). */
  lift: number;
  /** Extra distance back on the bench, meters (negative moves toward the edge). */
  sitBack: number;
  /** Calm head turn toward a neighbour, radians. */
  chat: number;
  /** Calm body turn toward a neighbour, radians. */
  turn: number;
  /** 0 seated, 1 fully up. */
  rise: number;
}

/** 0..1 from a phase and a salt: a stable per-person value. */
function share(phase: number, salt: number): number {
  const v = (phase / FULL_TURN * (1 + salt) + salt) % 1;
  return v < 0 ? v + 1 : v;
}

/** The posture of the spectator with bob phase `phase`. */
export function seatedPosture(phase: number): SeatedPosture {
  return POSTURES[Math.min(POSTURES.length - 1, Math.floor(share(phase, POSTURE_SALT) * POSTURES.length))] as SeatedPosture;
}

/** +1 or -1: which side a person slouches toward or which neighbour they chat with. */
export function postureSide(phase: number): number {
  return share(phase, SIDE_SALT) < HALF ? -1 : 1;
}

/** The excitement at which the spectator with phase `phase` starts to rise. */
export function riseOnset(phase: number): number {
  return RISE_ONSET_MIN + share(phase, ONSET_SALT) * RISE_ONSET_SPAN;
}

/** How far up (0..1) the spectator with phase `phase` is at `excitement`. */
export function riseAmount(phase: number, excitement: number): number {
  return Math.min(1, Math.max(0, (excitement - riseOnset(phase)) / RISE_RAMP));
}

/** Seated offsets for the spectator with phase `phase` at `time` with the crowd at `excitement`: the posture fades as excitement grows and the rise takes over. */
export function seatedOffset(phase: number, time: number, excitement: number): SeatedOffset {
  const shape = POSTURE_SHAPES[seatedPosture(phase)];
  const side = postureSide(phase);
  const calm = 1 - Math.min(1, Math.max(0, excitement));
  const rise = riseAmount(phase, excitement);
  const rock = Math.sin(time * ROCK_RATE + phase) * shape.rock;
  const chatting = HALF + HALF * Math.sin(time * CHAT_RATE + phase);
  return {
    pitch: (shape.pitch + rock) * calm * (1 - rise) + RISE_PITCH * rise,
    roll: shape.roll * side * calm,
    lift: -shape.drop * calm + RISE_LIFT * rise,
    sitBack: shape.sitBack * calm - RISE_FORWARD * rise,
    chat: shape.chat * side * calm * chatting,
    turn: shape.turn * side * calm * (HALF + HALF * chatting),
    rise,
  };
}
