/**
 * Measures replay link sizes against the MAX_REPLAY_CHARS budget for 60- and 99-second fights.
 * A keyboard player against the CPU must fit comfortably; two restless analog players for the full 99 seconds may not,
 * and then shareableReplay returns null so the result screen says the replay is too long instead of sharing a broken link.
 * Sizes depend only on the recorded controls, so the controls are recorded without simulating the fight.
 */
import { describe, expect, it } from 'vitest';
import { MATCH_TIME_TICKS, TICK_RATE } from '../../fight/fightConstants';
import { createMatch } from '../../fight/matchSetup';
import { PlayerId } from '../../input/controlFrame';
import { Twist } from '../../rivalry/rivalryTypes';
import { ArenaKind } from '../../view/arenaKinds';
import { buildMatchSetup } from '../matchPlan';
import { decodeReplay, encodeReplay, MAX_REPLAY_CHARS, shareableReplay } from './replayCodec';
import { keyboardScript, planOf, recordControls, restlessScript, scriptRng } from './replayTestKit';

const SHORT_FIGHT_TICKS = 60 * TICK_RATE;
/** A typical keyboard fight stays under this share of the budget, leaving room for busier players. */
const TYPICAL_SHARE = 0.5;
const GUARD = 0.15;

describe('replay sizes', () => {
  const duel = planOf([[PlayerId.One], [null]], 11, ArenaKind.Parliament, Twist.None);
  const final = createMatch(buildMatchSetup(duel));

  it.each([SHORT_FIGHT_TICKS, MATCH_TIME_TICKS])('fits a %i-tick keyboard duel well inside the budget', (ticks) => {
    const sizes = [1, 2, 3].map((seed) => encodeReplay(recordControls(duel, keyboardScript(scriptRng(seed), GUARD), ticks, final)).length);
    for (const size of sizes) expect(size).toBeLessThan(MAX_REPLAY_CHARS * TYPICAL_SHARE);
  });

  it('fits a 99-second 2v2 with one analog player', () => {
    const plan = planOf([[PlayerId.One, null], [null, null]], 12, ArenaKind.Museum, Twist.None);
    const log = recordControls(plan, restlessScript(scriptRng(4)), MATCH_TIME_TICKS, createMatch(buildMatchSetup(plan)));
    const text = shareableReplay(log);
    expect(text).not.toBeNull();
    expect(decodeReplay(text ?? '')).toEqual(log);
  });

  it('refuses to share a replay longer than the budget', () => {
    const plan = planOf([[PlayerId.One, null], [PlayerId.Two, null]], 13, ArenaKind.Studio, Twist.None);
    const busy = recordControls(plan, restlessScript(scriptRng(5)), MATCH_TIME_TICKS, createMatch(buildMatchSetup(plan)));
    expect(encodeReplay(busy).length).toBeGreaterThan(MAX_REPLAY_CHARS);
    expect(shareableReplay(busy)).toBeNull();
    expect(shareableReplay(null)).toBeNull();
  });
});
