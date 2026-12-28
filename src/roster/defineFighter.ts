/**
 * Compact builder for roster entries so the category files read like a table.
 * Stats are given as [power, speed, toughness], colours as [suit, accent, skin, hair] and the kit as
 * [build, outfit, neckwear, headwear, prop], and the signature as [finisher style, gesture, projectile].
 * It only reshapes data; validation happens in roster.ts.
 */
import { SuitCut, type LookKit } from './lookTypes';
import type { Category, FighterDef } from './rosterTypes';
import type { Signature } from './signatureTypes';

export type StatTriple = readonly [power: number, speed: number, toughness: number];
/** The cut a row gets when it names none: the plain suit every fighter wore before cuts existed. */
export const DEFAULT_SUIT_CUT = SuitCut.Classic;

export type ColorQuad = readonly [suit: number, accent: number, skin: number, hair: number];

export interface FighterRow {
  id: string;
  name: string;
  nickname: string;
  finisher: string;
  stats: StatTriple;
  colors: ColorQuad;
  kit: LookKit;
  signature: Signature;
  boss: boolean;
  /** How a suit-type outfit is cut; DEFAULT_SUIT_CUT when left out. */
  cut?: SuitCut;
}

export function defineFighter(category: Category, row: Readonly<FighterRow>): FighterDef {
  const [power, speed, toughness] = row.stats;
  const [suitColor, accentColor, skinColor, hairColor] = row.colors;
  const [build, outfit, neckwear, headwear, prop] = row.kit;
  const [style, gesture, projectile] = row.signature;
  return {
    id: row.id,
    name: row.name,
    nickname: row.nickname,
    category,
    stats: { power, speed, toughness },
    finisher: row.finisher,
    look: { build, outfit, neckwear, headwear, prop, cut: row.cut ?? DEFAULT_SUIT_CUT, suitColor, accentColor, skinColor, hairColor },
    signature: { style, gesture, projectile },
    boss: row.boss,
  };
}
