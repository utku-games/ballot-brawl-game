/**
 * The CPU side of a match's per-tick inputs: one seeded brain per CPU slot, shared by live fights and replays.
 * Given the state and the inputs of the player-driven slots, it fills in every other slot with the AI's decision,
 * calling the seeded Rng in fighter order so the same state, player inputs and seed always give the same result.
 * A slot a player takes over loses its CPU memory, so a fighter handed back to the CPU later starts fresh.
 */
import { createRng, type Rng } from '@utku/engine';
import { type AiMemory, FRESH_MEMORY, thinkAi } from '../../ai/aiBrain';
import { profileForLevel, type AiProfile } from '../../ai/aiProfile';
import type { FighterInput, MatchState } from '../../fight/fightTypes';

/** CPU skill used for a slot missing from the levels map. */
const FALLBACK_CPU_LEVEL = 0.5;

export class CpuPilot {
  private readonly rng: Rng;
  private readonly profiles = new Map<string, AiProfile>();
  private readonly memories = new Map<string, AiMemory>();
  private readonly fallback = profileForLevel(FALLBACK_CPU_LEVEL);

  /** levels maps slot ids to CPU skill (0..1); seed is the match plan's seed. */
  constructor(levels: ReadonlyMap<string, number>, seed: number) {
    this.rng = createRng(seed);
    for (const [slot, level] of levels) this.profiles.set(slot, profileForLevel(level));
  }

  /** One input per fighter: human[slot] for player-driven slots, the CPU's decision for the rest. */
  inputs(state: Readonly<MatchState>, human: ReadonlyMap<string, FighterInput>): FighterInput[] {
    return state.fighters.map((f) => {
      const own = human.get(f.slotId);
      if (own) {
        this.memories.delete(f.slotId);
        return own;
      }
      const memory = this.memories.get(f.slotId) ?? FRESH_MEMORY;
      const d = thinkAi(state, f, this.profiles.get(f.slotId) ?? this.fallback, memory, this.rng);
      this.memories.set(f.slotId, d.memory);
      return d.input;
    });
  }
}
