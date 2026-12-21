/**
 * Browser entry of scripts/review/review.html, the page utku-review opens for each Ballot Brawl review camera.
 * It pins the clock and random seed, counts draws, boots the game or the lineup scene, plays the camera's steps and
 * reports the per-frame draw calls and triangles (with `mode=fps`, the measured frame rate too) through reportReview.
 * It is served only by the dev server; production builds bundle index.html alone.
 */
import { BROWSER_CLOCK, measureFrames, reportReview, type MeasurePlan } from '@utku/engine';
import { FIXED_CLOCK, pinnedNow, seededRandom } from './pageClock.ts';
import { installDrawTally, perFrame, type DrawTally, type FrameCounters } from './drawTally.ts';
import { PUNCH_GAP_MS, ShotEntry, StepKind, shotFor, type ShotStep } from './reviewShots.ts';

/** Module paths the dev server serves; kept as strings so the scripts typecheck does not pull in the game's sources. */
const ENTRY_MODULES: Readonly<Record<ShotEntry, string>> = {
  [ShotEntry.Game]: '/src/main.ts',
  [ShotEntry.Lineup]: '/src/dev/lineupScene.ts',
};
const SHOT_PARAM = 'shot';
const MODE_PARAM = 'mode';
const FPS_MODE = 'fps';
/** Frames over which the draw counters are averaged once the shot has settled. */
const COUNTER_FRAMES = 30;
/**
 * Frame-rate run: 5 s with the first fifth dropped. The engine's default run is longer than the fights last, so it would
 * also time the results menu, where nothing is drawn; the counters taken after the run show whether it stayed in the fight.
 */
const REVIEW_MEASURE: Readonly<MeasurePlan> = { seconds: 5, skippedShare: 0.2 };
const WALK_KEY = 'KeyD';
const PUNCH_KEY = 'KeyJ';

class ReviewPageError extends Error {
  override name = 'ReviewPageError';
}

const realStart = performance.now();
Date.now = pinnedNow(FIXED_CLOCK, () => performance.now() - realStart);
Math.random = seededRandom(FIXED_CLOCK.randomSeed);
const tally: DrawTally = { calls: 0, triangles: 0 };
installDrawTally(tally);

function key(type: 'keydown' | 'keyup', code: string): void {
  window.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }));
}

function clickButton(label: string, partial: boolean): void {
  const buttons = [...document.querySelectorAll('button')];
  const found = buttons.find((b) => {
    const text = (b.textContent ?? '').trim();
    return partial ? text.includes(label) : text === label;
  });
  if (!found) throw new ReviewPageError(`no button labelled "${label}"`);
  found.click();
}

async function play(step: ShotStep): Promise<void> {
  if (step.kind === StepKind.Wait) return BROWSER_CLOCK.wait(step.ms);
  if (step.kind === StepKind.Click) return clickButton(step.label, step.partial);
  key('keydown', WALK_KEY);
  for (let i = 0; i < step.punches; i++) {
    key('keydown', PUNCH_KEY);
    key('keyup', PUNCH_KEY);
    await BROWSER_CLOCK.wait(PUNCH_GAP_MS);
  }
  key('keyup', WALK_KEY);
}

/** Averages the draw counters over the next COUNTER_FRAMES frames. */
async function sampleCounters(): Promise<FrameCounters> {
  await BROWSER_CLOCK.nextFrame();
  tally.calls = 0;
  tally.triangles = 0;
  for (let i = 0; i < COUNTER_FRAMES; i++) await BROWSER_CLOCK.nextFrame();
  return perFrame(tally, COUNTER_FRAMES);
}

void reportReview(async () => {
  const query = new URLSearchParams(location.search);
  const shot = shotFor(query.get(SHOT_PARAM));
  await import(/* @vite-ignore */ ENTRY_MODULES[shot.entry]);
  for (const step of shot.steps) await play(step);
  if (query.get(MODE_PARAM) !== FPS_MODE) return { counters: await sampleCounters() };
  const rate = await measureFrames(() => undefined, REVIEW_MEASURE, BROWSER_CLOCK);
  return { ...rate, counters: await sampleCounters() };
}, document.body);
