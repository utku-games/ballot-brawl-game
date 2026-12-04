/**
 * Player-facing names and one-line explanations for every attack, kit, special mechanic and finisher style.
 * The tables are keyed by the simulation's own enums, so the type checker fails when a move, kit or style is added
 * without its text.
 * Pure data read by the move list builder; the numbers each line describes live in the fight layer's move tables.
 */
import { MoveKit } from '../../fight/moveKits';
import { MoveKind } from '../../fight/moveTypes';
import type { SpecialMove } from '../../fight/specialLibrary';
import { FinisherStyle } from '../../roster/signatureTypes';

/** Display name of every move kind. */
export const MOVE_NAMES: Readonly<Record<MoveKind, string>> = {
  [MoveKind.Punch]: 'Punch',
  [MoveKind.Kick]: 'Kick',
  [MoveKind.Finisher]: 'Finisher',
  [MoveKind.Item]: 'Item throw',
  [MoveKind.FlyingPunch]: 'Flying punch',
  [MoveKind.Headbutt]: 'Headbutt',
  [MoveKind.ShoulderCharge]: 'Shoulder charge',
  [MoveKind.Dropkick]: 'Dropkick',
  [MoveKind.BicycleKick]: 'Bicycle kick',
  [MoveKind.SlideKick]: 'Slide kick',
  [MoveKind.Uppercut]: 'Uppercut',
  [MoveKind.SpinningBackfist]: 'Spinning backfist',
  [MoveKind.BackflipKick]: 'Backflip kick',
  [MoveKind.SpinKick]: 'Spin kick',
  [MoveKind.Bite]: 'Bite',
  [MoveKind.Bullrush]: 'Bullrush',
  [MoveKind.LeapSlam]: 'Leap slam',
  [MoveKind.Tornado]: 'Tornado',
  [MoveKind.Counter]: 'Counter',
  [MoveKind.Shockwave]: 'Shockwave',
  [MoveKind.Grab]: 'Grab',
};

/** One line on each of the seven signature special mechanics. */
export const SPECIAL_TEXT: Readonly<Record<SpecialMove, string>> = {
  [MoveKind.Bite]: 'Quick and close; drains a lot of guard.',
  [MoveKind.Bullrush]: 'Long charge that knocks down.',
  [MoveKind.LeapSlam]: 'Leaps in and lands hitting all around; knocks down.',
  [MoveKind.Tornado]: 'Spins, hitting everyone nearby several times.',
  [MoveKind.Counter]: 'A stance: an attack landing on it is turned back on the attacker.',
  [MoveKind.Shockwave]: 'Pushes everyone nearby far back.',
  [MoveKind.Grab]: 'Goes through a block and throws.',
};

/** One line on how each move plays; the specials reuse SPECIAL_TEXT. */
export const MOVE_TEXT: Readonly<Record<MoveKind, string>> = {
  ...SPECIAL_TEXT,
  [MoveKind.Punch]: 'Quick jab; the fastest attack.',
  [MoveKind.Kick]: 'Slower, with more reach and knockback.',
  [MoveKind.Finisher]: 'Needs a full power meter.',
  [MoveKind.Item]: 'Throws the item in hand.',
  [MoveKind.FlyingPunch]: 'Dashes in behind a long punch.',
  [MoveKind.Headbutt]: 'Short lunge with a heavy hit and long stun.',
  [MoveKind.ShoulderCharge]: 'Charges forward and shoves hard.',
  [MoveKind.Dropkick]: 'Leaping kick that knocks down.',
  [MoveKind.BicycleKick]: 'Wide flurry of kicks while moving in.',
  [MoveKind.SlideKick]: 'Low slide with long reach that knocks down.',
  [MoveKind.Uppercut]: 'Steps back into a rising punch.',
  [MoveKind.SpinningBackfist]: 'Backs off while hitting all around.',
  [MoveKind.BackflipKick]: 'Flips away, kicking on the way.',
  [MoveKind.SpinKick]: 'Steps back into a kick that hits all around.',
};

/** One line on each finisher style. */
export const FINISHER_TEXT: Readonly<Record<FinisherStyle, string>> = {
  [FinisherStyle.Smash]: 'Smash: a heavy close hit in a wide arc.',
  [FinisherStyle.Rush]: 'Rush: a dash that ploughs through everyone in its path.',
  [FinisherStyle.Throw]: 'Throw: a projectile that hits the first enemy it reaches.',
  [FinisherStyle.Quake]: 'Quake: a ground slam that hits everyone close by, even behind.',
};

/** Display name of each move kit. */
export const KIT_NAMES: Readonly<Record<MoveKit, string>> = {
  [MoveKit.Bruiser]: 'Bruiser',
  [MoveKit.Acrobat]: 'Acrobat',
  [MoveKit.Brawler]: 'Brawler',
  [MoveKit.Trickster]: 'Trickster',
};
