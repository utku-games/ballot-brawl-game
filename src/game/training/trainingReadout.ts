/**
 * Training's combo readout: the hits and damage of the player's current or last combo on the dummy.
 * A hit continues the combo when its target was still reeling (stunned, knocked down or guard-broken) as the tick
 * began, or when an earlier hit of the same tick already landed; any other hit starts a new combo.
 * Pure functions over the states before and after a tick, plus the text the training bar shows.
 */
import { ActionKind, type MatchState } from '../../fight/fightTypes';

export interface ComboReadout {
  hits: number;
  damage: number;
}

/** No combo landed yet. */
export const NO_COMBO: Readonly<ComboReadout> = { hits: 0, damage: 0 };

/** Actions a hit can be chained onto. */
const REELING: ReadonlySet<ActionKind> = new Set([ActionKind.Hitstun, ActionKind.Knockdown, ActionKind.GuardBroken]);
const EMPTY_TEXT = 'Hit the dummy to see combo damage';
const ONE_HIT = 'hit';
const MANY_HITS = 'hits';

/** The readout after one tick: before is the state the tick started from, after its result, attacker the player's slot id. */
export function nextReadout(current: Readonly<ComboReadout>, before: Readonly<MatchState>, after: Readonly<MatchState>, attacker: string): ComboReadout {
  let out: ComboReadout = { ...current };
  let chained = false;
  for (const e of after.events) {
    if (e.kind !== 'hit' || e.attacker !== attacker) continue;
    const target = before.fighters.find((f) => f.slotId === e.target);
    const reeling = target !== undefined && REELING.has(target.action.kind);
    out = (reeling || chained) && out.hits > 0 ? { hits: out.hits + 1, damage: out.damage + e.damage } : { hits: 1, damage: e.damage };
    chained = true;
  }
  return out;
}

/** The bar's line for a readout, damage rounded to whole points. */
export function readoutText(r: Readonly<ComboReadout>): string {
  if (r.hits === 0) return EMPTY_TEXT;
  return `Combo: ${r.hits} ${r.hits === 1 ? ONE_HIT : MANY_HITS}, ${Math.round(r.damage)} damage`;
}
