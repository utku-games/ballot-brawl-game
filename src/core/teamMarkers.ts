/**
 * Team markers: the colour, shape and letter that identify each side of a match, for up to four sides.
 * Every side differs in all three at once, so the HUD badges and the floor rings never rely on colour alone.
 * The palette is the single source of team colours for the 3D view and the DOM theme, checked by colourVision.ts.
 */
import { InvalidStateError } from './errors';

export enum TeamShape {
  Circle = 'circle',
  Square = 'square',
  Triangle = 'triangle',
  Diamond = 'diamond',
}

export interface TeamMarker {
  /** Side index, 0 based. */
  team: number;
  /** 0xRRGGBB for Three.js. */
  hex: number;
  /** The same colour as a CSS hex string. */
  css: string;
  shape: TeamShape;
  /** Single letter shown inside the HUD badge. */
  letter: string;
  /** Spoken name, for example "Team A (blue circle)". */
  name: string;
}

/** Team colours: blue, red, cyan and gold, chosen to stay apart under the common colour-vision deficiencies. */
export const TEAM_PALETTE: readonly number[] = [0x3a8dff, 0xff4a4a, 0x40e0e0, 0xf2c23a];
const TEAM_SHAPES: readonly TeamShape[] = [TeamShape.Circle, TeamShape.Square, TeamShape.Triangle, TeamShape.Diamond];
const TEAM_LETTERS: readonly string[] = ['A', 'B', 'C', 'D'];
const COLOUR_NAMES: readonly string[] = ['blue', 'red', 'cyan', 'gold'];
/** Most sides a match can have (Party free-for-all). */
export const MAX_MARKED_TEAMS = TEAM_PALETTE.length;
const HEX_DIGITS = 6;
const HEX_RADIX = 16;

/** 0xRRGGBB as a CSS colour string. */
export function cssHex(hex: number): string {
  return `#${hex.toString(HEX_RADIX).padStart(HEX_DIGITS, '0')}`;
}

/** The marker of a side; raises InvalidStateError for a side outside 0..MAX_MARKED_TEAMS-1. */
export function teamMarker(team: number): TeamMarker {
  if (!Number.isInteger(team) || team < 0 || team >= MAX_MARKED_TEAMS) {
    throw new InvalidStateError(`No team marker for side ${team}`);
  }
  const hex = TEAM_PALETTE[team];
  const shape = TEAM_SHAPES[team];
  const letter = TEAM_LETTERS[team];
  return { team, hex, css: cssHex(hex), shape, letter, name: `Team ${letter} (${COLOUR_NAMES[team]} ${shape})` };
}
