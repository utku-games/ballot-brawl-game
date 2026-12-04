/**
 * Proves a recorded match replays to the identical state: live play is recorded, encoded, decoded and played back.
 * Hashes of the whole match state are compared every second of fight time and at the end, for duels, 2v2 with swaps and
 * two local players, a free-for-all, every twist and arenas with and without ring-outs.
 * A tampered recording must play out differently, which shows the comparison is sensitive.
 */
import { describe, expect, it } from 'vitest';
import { PlayerId } from '../../input/controlFrame';
import { Twist } from '../../rivalry/rivalryTypes';
import { ArenaKind } from '../../view/arenaKinds';
import { decodeReplay, encodeReplay } from './replayCodec';
import { playBack, playLive, planOf, restlessScript, scriptRng } from './replayTestKit';
import type { ReplayLog } from './replayTypes';
import { CPU_CONTROL } from './slotControl';
import { hashState } from './stateHash';

/** Many full matches of simulation and AI take a few seconds when the suite shares the CPU. */
const LONG_TIMEOUT_MS = 30000;

const CASES: readonly { name: string; teams: (PlayerId | null)[][]; arena: ArenaKind; twist: Twist }[] = [
  { name: 'duel against the CPU', teams: [[PlayerId.One], [null]], arena: ArenaKind.Parliament, twist: Twist.None },
  { name: 'duel on the rooftop with turbo', teams: [[PlayerId.One], [null]], arena: ArenaKind.Rooftop, twist: Twist.Turbo },
  { name: '2v2 with swaps', teams: [[PlayerId.One, null], [null, null]], arena: ArenaKind.Museum, twist: Twist.HeavyHitters },
  { name: 'two local players', teams: [[PlayerId.One, null], [PlayerId.Two, null]], arena: ArenaKind.Studio, twist: Twist.Blackout },
  { name: 'party free-for-all', teams: [[PlayerId.One], [null], [null], [null]], arena: ArenaKind.Rooftop, twist: Twist.None },
];

describe('replay determinism', () => {
  it.each(CASES.map((c, i) => [c.name, c, i] as const))('replays a %s identically', (_name, c, i) => {
    const plan = planOf(c.teams, 101 + i, c.arena, c.twist);
    const live = playLive(plan, restlessScript(scriptRng(7 + i)));
    const decoded = decodeReplay(encodeReplay(live.log));
    const back = playBack(decoded);
    expect(back.hashes).toEqual(live.hashes);
    expect(back.final.tick).toBe(live.final.tick);
    expect(hashState(back.final)).toBe(decoded.finalHash);
    expect(back.inputs.done).toBe(true);
    expect(back.inputs.played).toBe(live.log.ticks);
  }, LONG_TIMEOUT_MS);

  it('plays out differently when a recorded control is changed', () => {
    const plan = planOf([[PlayerId.One], [null]], 5, ArenaKind.Parliament, Twist.None);
    const live = playLive(plan, restlessScript(scriptRng(3)));
    const [first, ...rest] = live.log.slots[0];
    const tampered: ReplayLog = { ...live.log, slots: [[{ ...first, control: CPU_CONTROL }, ...rest], ...live.log.slots.slice(1)] };
    expect(playBack(tampered).hashes).not.toEqual(live.hashes);
  }, LONG_TIMEOUT_MS);
});
