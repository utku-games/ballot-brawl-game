/**
 * Builds a fighter's move list (basics, kit moves, signature special and finisher) with the inputs for one device.
 * Every row comes from the data the simulation uses: the combat profile built like a match's, attackFor for the kit's
 * directional moves, the signature special table and the finisher style, so the list cannot drift from the fight.
 * Pure; the button names come from input/buttonLabels.ts and the texts from moveText.ts.
 */
import { combatProfile, NO_MODIFIERS } from '../../fight/combatProfile';
import { TICK_RATE } from '../../fight/fightConstants';
import { AttackButton, attackFor, type MoveKit, StickDirection } from '../../fight/moveKits';
import { MoveKind } from '../../fight/moveTypes';
import { SPECIAL_COOLDOWN_TICKS } from '../../fight/specialLibrary';
import { buttonLabels, type ButtonLabels } from '../../input/buttonLabels';
import type { InputDevice } from '../../input/controlScheme';
import { fighterById } from '../../roster/roster';
import { signatureSpecialOf } from '../../roster/signatureSpecials';
import { FINISHER_TEXT, KIT_NAMES, MOVE_NAMES, MOVE_TEXT, SPECIAL_TEXT } from './moveText';

/** Section titles, in the order the list shows them. */
export enum MoveSection {
  Basics = 'Basics',
  Kit = 'Kit',
  Special = 'Signature special',
  Finisher = 'Finisher',
}

/** One row: what the move is called, what to press and what it does. */
export interface MoveEntry {
  /** The simulation's move, or null for actions that are not attacks (defend, taunt). */
  move: MoveKind | null;
  name: string;
  input: string;
  detail: string;
}

export interface MoveListSection {
  section: MoveSection;
  title: string;
  rows: MoveEntry[];
}

export interface MoveList {
  fighterName: string;
  sections: MoveListSection[];
}

/** Rows for walking toward and away from the rival, in this order, for each attack button. */
const DIRECTIONS: readonly StickDirection[] = [StickDirection.Toward, StickDirection.Away];
const BUTTONS: readonly AttackButton[] = [AttackButton.Punch, AttackButton.Kick];
const DIRECTION_WORDS: Readonly<Record<StickDirection, string>> = {
  [StickDirection.Standing]: '',
  [StickDirection.Toward]: 'toward',
  [StickDirection.Away]: 'away',
};
const DEFEND_NAME = 'Defend';
const DEFEND_TEXT = 'Takes no damage, but blocked hits drain the guard; an empty guard breaks.';
const TAUNT_NAME = 'Taunt';
const TAUNT_TEXT = 'Finish it without being hit to earn power.';
const HOLD_PREFIX = 'Hold';
const FULL_METER_PREFIX = 'Full meter +';
const RECHARGE_PREFIX = 'Recharges in';
const SECONDS_UNIT = 's';

function pressFor(button: AttackButton, labels: Readonly<ButtonLabels>): string {
  return button === AttackButton.Punch ? labels.punch : labels.kick;
}

function basics(labels: Readonly<ButtonLabels>): MoveEntry[] {
  return [
    { move: MoveKind.Punch, name: MOVE_NAMES[MoveKind.Punch], input: labels.punch, detail: MOVE_TEXT[MoveKind.Punch] },
    { move: MoveKind.Kick, name: MOVE_NAMES[MoveKind.Kick], input: labels.kick, detail: MOVE_TEXT[MoveKind.Kick] },
    { move: null, name: DEFEND_NAME, input: `${HOLD_PREFIX} ${labels.defend}`, detail: DEFEND_TEXT },
    { move: null, name: TAUNT_NAME, input: labels.taunt, detail: TAUNT_TEXT },
  ];
}

function kitRows(kit: MoveKit, labels: Readonly<ButtonLabels>): MoveEntry[] {
  return BUTTONS.flatMap((button) => DIRECTIONS.map((direction) => {
    const move = attackFor(button, direction, kit);
    const input = `${labels.move} ${DIRECTION_WORDS[direction]} + ${pressFor(button, labels)}`;
    return { move, name: MOVE_NAMES[move], input, detail: MOVE_TEXT[move] };
  }));
}

/** The move list of a roster fighter, with the inputs printed for a device. */
export function moveListFor(fighterId: string, device: InputDevice): MoveList {
  const def = fighterById(fighterId);
  const special = signatureSpecialOf(def.id);
  const profile = combatProfile(def.stats, NO_MODIFIERS, def.signature.style, special.move);
  const labels = buttonLabels(device);
  const recharge = `${RECHARGE_PREFIX} ${SPECIAL_COOLDOWN_TICKS / TICK_RATE} ${SECONDS_UNIT}.`;
  return {
    fighterName: def.name,
    sections: [
      { section: MoveSection.Basics, title: MoveSection.Basics, rows: basics(labels) },
      { section: MoveSection.Kit, title: `${MoveSection.Kit}: ${KIT_NAMES[profile.kit]}`, rows: kitRows(profile.kit, labels) },
      {
        section: MoveSection.Special,
        title: MoveSection.Special,
        rows: [{ move: profile.special, name: `${special.name} (${MOVE_NAMES[profile.special]})`, input: labels.special, detail: `${SPECIAL_TEXT[profile.special]} ${recharge}` }],
      },
      {
        section: MoveSection.Finisher,
        title: MoveSection.Finisher,
        rows: [{ move: MoveKind.Finisher, name: def.finisher, input: `${FULL_METER_PREFIX} ${labels.special}`, detail: FINISHER_TEXT[profile.finisher] }],
      },
    ],
  };
}
