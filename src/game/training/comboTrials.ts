/**
 * Combo trials for Training: six goals per fighter, built from that fighter's own kit, signature special and finisher.
 * They run from chaining two hits, through three- and four-hit combos, to landing the kit's forward punch move, the
 * special (a Counter special needs the dummy set to CPU attacks) and the finisher (fill the meter from the menu).
 * Pure: trialsFor names each goal for one input device and TrialRun checks every tick's readout and hit events.
 */
import { combatProfile, NO_MODIFIERS } from '../../fight/combatProfile';
import type { FightEvent } from '../../fight/fightTypes';
import { AttackButton, attackFor, StickDirection } from '../../fight/moveKits';
import { MoveKind } from '../../fight/moveTypes';
import { buttonLabels } from '../../input/buttonLabels';
import type { InputDevice } from '../../input/controlScheme';
import { fighterById } from '../../roster/roster';
import { signatureSpecialOf } from '../../roster/signatureSpecials';
import { MOVE_NAMES } from './moveText';
import type { ComboReadout } from './trainingReadout';

/** What a trial asks for: a combo of at least some hits, or one hit with a given move. */
export type TrialGoal = { kind: 'combo'; hits: number } | { kind: 'move'; move: MoveKind };

export interface ComboTrial {
  /** Stable id, saved once cleared. */
  id: string;
  text: string;
  goal: TrialGoal;
}

/** Hits of the three combo trials, in the order they are asked. */
export const COMBO_TRIAL_HITS = [2, 3, 4] as const;
const COMBO_IDS = ['chain-2', 'combo-3', 'combo-4'] as const;
const KIT_ID = 'kit-move';
const SPECIAL_ID = 'special';
const FINISHER_ID = 'finisher';
const COUNTER_HINT = '(set the dummy to CPU attacks)';
const FINISHER_HINT = '(fill the power meter from the menu)';

function comboText(hits: number): string {
  return hits === COMBO_TRIAL_HITS[0] ? 'Chain two hits on the dummy' : `Land a ${hits}-hit combo`;
}

/** The six trials of a fighter, with inputs written for device. */
export function trialsFor(fighterId: string, device: InputDevice): ComboTrial[] {
  const def = fighterById(fighterId);
  const special = signatureSpecialOf(def.id);
  const profile = combatProfile(def.stats, NO_MODIFIERS, def.signature.style, special.move);
  const labels = buttonLabels(device);
  const kitMove = attackFor(AttackButton.Punch, StickDirection.Toward, profile.kit);
  const combos = COMBO_TRIAL_HITS.map((hits, i): ComboTrial => ({ id: COMBO_IDS[i], text: comboText(hits), goal: { kind: 'combo', hits } }));
  const counter = profile.special === MoveKind.Counter;
  return [
    combos[0],
    combos[1],
    { id: KIT_ID, text: `Land ${MOVE_NAMES[kitMove]} (${labels.move} toward + ${labels.punch})`, goal: { kind: 'move', move: kitMove } },
    combos[2],
    {
      id: SPECIAL_ID,
      text: `${counter ? 'Counter an attack with' : 'Land'} ${special.name} (${labels.special})${counter ? ` ${COUNTER_HINT}` : ''}`,
      goal: { kind: 'move', move: profile.special },
    },
    { id: FINISHER_ID, text: `Land your finisher, ${def.finisher} ${FINISHER_HINT}`, goal: { kind: 'move', move: MoveKind.Finisher } },
  ];
}

/**
 * True when one tick met goal: readout is the combo after the tick, events its events, attacker the player's slot.
 * A combo goal counts only on a tick where the player landed a hit, so a combo from before the trial began never clears it.
 */
export function goalMet(goal: Readonly<TrialGoal>, readout: Readonly<ComboReadout>, events: readonly FightEvent[], attacker: string): boolean {
  const hits = events.filter((e) => e.kind === 'hit' && e.attacker === attacker);
  if (goal.kind === 'combo') return hits.length > 0 && readout.hits >= goal.hits;
  return hits.some((e) => e.kind === 'hit' && e.move === goal.move);
}

/** One fighter's trials in a Training session: which is current, which are cleared, and skipping ahead. */
export class TrialRun {
  private readonly cleared: Set<string>;
  private index: number;

  /** done holds the ids cleared in earlier sessions. */
  constructor(readonly trials: readonly ComboTrial[], done: Iterable<string>) {
    this.cleared = new Set([...done].filter((id) => trials.some((t) => t.id === id)));
    this.index = Math.max(0, trials.findIndex((t) => !this.cleared.has(t.id)));
  }

  /** The trial being worked on. */
  get current(): ComboTrial {
    return this.trials[this.index];
  }

  get clearedCount(): number {
    return this.cleared.size;
  }

  /** True when every trial is cleared. */
  get allCleared(): boolean {
    return this.cleared.size === this.trials.length;
  }

  isCleared(id: string): boolean {
    return this.cleared.has(id);
  }

  /** Checks one tick; returns the trial it cleared (and moves on to the next one not yet cleared), or null. */
  observe(readout: Readonly<ComboReadout>, events: readonly FightEvent[], attacker: string): ComboTrial | null {
    const trial = this.current;
    if (this.cleared.has(trial.id) || !goalMet(trial.goal, readout, events, attacker)) return null;
    this.cleared.add(trial.id);
    this.advance();
    return trial;
  }

  /** Moves to the next trial, wrapping round; cleared ones are skipped unless all are cleared. */
  advance(): void {
    for (let step = 1; step <= this.trials.length; step += 1) {
      const next = (this.index + step) % this.trials.length;
      if (!this.cleared.has(this.trials[next].id) || this.allCleared) {
        this.index = next;
        return;
      }
    }
  }

  /** Ids of every cleared trial, for the save. */
  clearedIds(): string[] {
    return [...this.cleared];
  }
}

/** The bar's line for a run: the current trial with its number, or a note that all are cleared. */
export function trialText(run: Readonly<TrialRun>): string {
  const total = run.trials.length;
  if (run.allCleared) return `Trials: all ${total} cleared`;
  return `Trial ${run.trials.indexOf(run.current) + 1}/${total}: ${run.current.text}`;
}
