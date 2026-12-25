/**
 * Rubber-limb stretch for the strike keys: a punch pulls its arm in for the end of the wind-up, snaps it long on the
 * first active frame and lets it settle back early in recovery, and a kick does the same with its leg.
 * The result is a length scale per striking limb (1 at rest), applied along the limb's own axis so the fist or foot
 * reaches further at the hit while the body, the head card and the other limbs keep their size.
 * Pure: action and frame in, limb scales out; FighterView applies them to the right arm and right leg pivots.
 */
import { ActionKind } from '../fight/fightTypes';
import { MoveKind, moveData } from '../fight/moves';
import { FinisherStyle } from '../roster/signatureTypes';

/** Extra length of the punching arm at the first active frame, as a share of its rest length. */
export const PUNCH_REACH = 0.3;
/** Extra length of the kicking leg at the first active frame, as a share of its rest length. */
export const KICK_REACH = 0.2;
/** How far the striking limb pulls in at the end of the wind-up, as a share of its rest length. */
export const WIND_UP_PULL = 0.08;
/** The pull-in builds over this last share of the startup frames. */
const WIND_UP_SHARE = 0.5;
/** Share of the peak reach still held on the last active frame. */
const ACTIVE_HOLD = 0.6;
/** The limb eases back to rest over this first share of the recovery frames. */
const SETTLE_SHARE = 0.4;
/** Fewest frames any phase is treated as lasting, so a one-frame phase cannot divide by zero. */
const MIN_FRAMES = 1;

export interface StretchInput {
  kind: ActionKind;
  move: MoveKind | null;
  frame: number;
  style: FinisherStyle;
}

/** Length scales of the two striking limbs this frame (1 at rest). */
export interface LimbStretch {
  armR: number;
  legR: number;
}

export const REST_STRETCH: Readonly<LimbStretch> = { armR: 1, legR: 1 };

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}

/** Signed extra length of the striking limb, as a share of its rest length, at a frame of a move with peak reach `reach`. */
export function strikeReach(move: MoveKind, frame: number, style: FinisherStyle, reach: number): number {
  const m = moveData(move, style);
  const windUpStart = m.startup * (1 - WIND_UP_SHARE);
  if (frame < m.startup) return -WIND_UP_PULL * clamp01((frame - windUpStart) / Math.max(MIN_FRAMES, m.startup - windUpStart));
  const activeEnd = m.startup + m.active;
  if (frame < activeEnd) return reach * (1 - (1 - ACTIVE_HOLD) * ((frame - m.startup) / Math.max(MIN_FRAMES, m.active)));
  const settle = Math.max(MIN_FRAMES, m.recovery * SETTLE_SHARE);
  return reach * ACTIVE_HOLD * (1 - clamp01((frame - activeEnd) / settle));
}

/** The limb length scales for one fighter this frame: only a punch's right arm or a kick's right leg ever stretch. */
export function limbStretch(input: Readonly<StretchInput>): LimbStretch {
  if (input.kind !== ActionKind.Attack || input.move === null) return REST_STRETCH;
  if (input.move === MoveKind.Punch) return { armR: 1 + strikeReach(MoveKind.Punch, input.frame, input.style, PUNCH_REACH), legR: 1 };
  if (input.move === MoveKind.Kick) return { armR: 1, legR: 1 + strikeReach(MoveKind.Kick, input.frame, input.style, KICK_REACH) };
  return REST_STRETCH;
}
