/**
 * One fighter slot's controls for one tick packed into a small integer, the unit a shared replay records.
 * The stick is quantised to STICK_STEPS steps per axis and the five fight buttons become bits, so a recorded control
 * turns back into exactly the FighterInput the live fight used; 0 (CPU_CONTROL) marks a slot the CPU drove.
 * Recording matches quantise the player's stick before it reaches the simulation, which keeps the replay bit-exact.
 */
import type { FighterInput } from '../../fight/fightTypes';
import { toFighterInput, type ControlFrame } from '../../input/controlFrame';

/** A packed slot control: CPU_CONTROL, or 1 + (stick and button bits) for a player-driven slot. */
export type SlotControl = number;

/** The slot was driven by the CPU this tick. */
export const CPU_CONTROL: SlotControl = 0;
/** Quantisation steps per stick axis on each side of centre; a full deflection is STICK_STEPS. */
export const STICK_STEPS = 8;
/** Values per stick axis: -STICK_STEPS..STICK_STEPS. */
const AXIS_VALUES = 2 * STICK_STEPS + 1;
/** Button bits, in this order. */
const BUTTONS = ['punch', 'kick', 'special', 'taunt', 'defend'] as const;
type Button = (typeof BUTTONS)[number];
const BUTTON_VALUES = 1 << BUTTONS.length;
/** Offset that keeps every player control above CPU_CONTROL. */
const PLAYER_OFFSET = 1;
/** Largest valid packed control. */
export const MAX_SLOT_CONTROL: SlotControl = PLAYER_OFFSET + AXIS_VALUES * AXIS_VALUES * BUTTON_VALUES - 1;

function quantize(axis: number): number {
  const clamped = Math.max(-1, Math.min(1, Number.isFinite(axis) ? axis : 0));
  return Math.round(clamped * STICK_STEPS);
}

/** Packs a player's frame (stick and fight buttons; swap and pause are not part of the fight) into a SlotControl. */
export function controlOf(frame: Readonly<ControlFrame>): SlotControl {
  let buttons = 0;
  BUTTONS.forEach((name, bit) => {
    if (frame[name]) buttons |= 1 << bit;
  });
  const x = quantize(frame.moveX) + STICK_STEPS;
  const y = quantize(frame.moveY) + STICK_STEPS;
  return PLAYER_OFFSET + (x * AXIS_VALUES + y) * BUTTON_VALUES + buttons;
}

/** True for a whole number that is CPU_CONTROL or a packed player control. */
export function isSlotControl(value: number): boolean {
  return Number.isInteger(value) && value >= CPU_CONTROL && value <= MAX_SLOT_CONTROL;
}

/** The fighter input a player control stands for; the same numbers every time, so replays stay exact. */
export function inputOf(control: SlotControl): FighterInput {
  const packed = control - PLAYER_OFFSET;
  const buttons = packed % BUTTON_VALUES;
  const stick = Math.floor(packed / BUTTON_VALUES);
  const flags = Object.fromEntries(BUTTONS.map((name, bit) => [name, (buttons & (1 << bit)) !== 0])) as Record<Button, boolean>;
  return toFighterInput({
    moveX: (Math.floor(stick / AXIS_VALUES) - STICK_STEPS) / STICK_STEPS,
    moveY: ((stick % AXIS_VALUES) - STICK_STEPS) / STICK_STEPS,
    ...flags,
    swap: false,
    pause: false,
  });
}
