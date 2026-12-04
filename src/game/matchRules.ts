/**
 * The hook a mode uses to change the rules of a live match without forking the simulation: it wraps each tick.
 * A MatchSession with rules calls them instead of stepMatch directly; the rules call stepMatch themselves and may
 * adjust the state before or after it (Training keeps the clock full and the fighters standing).
 * Pure interface; implementations must stay deterministic and must not mutate the state they are given.
 */
import type { FighterInput, MatchState } from '../fight/fightTypes';

export interface MatchRules {
  /** The next state from state and one input per fighter, in place of stepMatch. */
  step(state: Readonly<MatchState>, inputs: readonly Readonly<FighterInput>[]): MatchState;
}
