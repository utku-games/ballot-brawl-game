/**
 * Browser entry of scripts/review/review.html, the page utku-review opens for each Ballot Brawl review camera.
 * It pins the clock and random seed, counts draws, boots the game or the lineup scene, plays the camera's steps and
 * reports the per-frame draw calls and triangles, the graphics backend, the look tier and the material, program and pipeline counts
 * before and after the measured run (with `mode=fps`, the measured frame rate too) through reportReview, after playing the camera's finishing steps, which stop on the frame a punch lands so the
 * picture shows its sparks.
 * It is served only by the dev server; production builds bundle index.html alone.
 */
import { BROWSER_CLOCK, measureFrames, reportReview, type MeasurePlan } from '@utku/engine';
import { FIXED_CLOCK, pinnedNow, seededRandom } from './pageClock.ts';
import { addFrame, installDrawTally, perFrame, type DrawTally, type FrameCounters } from './drawTally.ts';
import { PUNCH_GAP_MS, ShotEntry, StepKind, Strike, shotFor, type ShotStep } from './reviewShots.ts';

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
/** The backend name a classic WebGLRenderer session publishes (core/rendererBackend.ts); the others are WebGPURenderer. */
const CLASSIC_BACKEND = 'webgl2';
/**
 * Frame-rate run: 5 s with the first fifth dropped. The engine's default run is longer than the fights last, so it would
 * also time the results menu, where nothing is drawn; the counters taken after the run show whether it stayed in the fight.
 */
const REVIEW_MEASURE: Readonly<MeasurePlan> = { seconds: 5, skippedShare: 0.2 };
const WALK_KEY = 'KeyD';
const PUNCH_KEY = 'KeyJ';
const KICK_KEY = 'KeyK';
/** The rival team's health bar fills; their scale changes on the frame a punch lands. */
const RIVAL_HEALTH = '.hud-team.right .hud-fill';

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

function rivalHealth(): string {
  return [...document.querySelectorAll<HTMLElement>(RIVAL_HEALTH)].map((e) => e.style.transform).join('|');
}

function press(code: string): void {
  key('keydown', code);
  key('keyup', code);
}

function punch(): void {
  press(PUNCH_KEY);
}

/** Throws `strike` until the rival's health changes, checking every frame, and returns on that frame. */
async function landHit(punches: number, strike: Strike): Promise<void> {
  const before = rivalHealth();
  for (let i = 0; i < punches; i++) {
    press(strike === Strike.Kick ? KICK_KEY : PUNCH_KEY);
    const until = performance.now() + PUNCH_GAP_MS;
    while (performance.now() < until) {
      await BROWSER_CLOCK.nextFrame();
      if (rivalHealth() !== before) return;
    }
  }
}

/** Waits frame by frame until the page shows `text`, or the timeout passes. */
async function untilText(text: string, timeoutMs: number): Promise<void> {
  const until = performance.now() + timeoutMs;
  while (!document.body.innerText.includes(text) && performance.now() < until) await BROWSER_CLOCK.nextFrame();
}

/** Walks toward the rival punching until the page shows `text`, at most `punches` times. */
async function pressureUntil(text: string, punches: number): Promise<void> {
  key('keydown', WALK_KEY);
  for (let i = 0; i < punches && !document.body.innerText.includes(text); i++) {
    punch();
    await BROWSER_CLOCK.wait(PUNCH_GAP_MS);
  }
  key('keyup', WALK_KEY);
}

async function play(step: ShotStep): Promise<void> {
  if (step.kind === StepKind.Wait) return BROWSER_CLOCK.wait(step.ms);
  if (step.kind === StepKind.UntilText) return untilText(step.text, step.timeoutMs);
  if (step.kind === StepKind.Press) return press(step.code);
  if (step.kind === StepKind.PressureUntil) return pressureUntil(step.text, step.punches);
  if (step.kind === StepKind.Click) return clickButton(step.label, step.partial);
  if (step.kind === StepKind.Hit) return landHit(step.punches, step.strike);
  key('keydown', WALK_KEY);
  for (let i = 0; i < step.punches; i++) {
    punch();
    await BROWSER_CLOCK.wait(PUNCH_GAP_MS);
  }
  key('keyup', WALK_KEY);
}

/** The page's session fields (src/view/sessionBackend.ts), read without importing the game's sources. */
interface SessionWindow extends Window {
  ballotBackend?: { backend: string };
  /** The look tier and why (src/view/lookSession.ts). */
  ballotLook?: { tier: string; reason: string };
  ballotCounters?: () => { drawCalls: number; triangles: number };
  ballotRenderStats?: () => { materials: number; programs: number; pipelines: number };
}

/**
 * Averages the draw counters over the next COUNTER_FRAMES frames. Classic WebGL sessions count through the wrapped
 * context; WebGPURenderer sessions (WebGPU or its WebGL2 backend) add up the renderer's own counters for each frame.
 */
async function sampleCounters(): Promise<FrameCounters> {
  const page = window as SessionWindow;
  const frameCounters = page.ballotBackend !== undefined && page.ballotBackend.backend !== CLASSIC_BACKEND ? page.ballotCounters : undefined;
  const rendererTally: DrawTally = { calls: 0, triangles: 0 };
  await BROWSER_CLOCK.nextFrame();
  tally.calls = 0;
  tally.triangles = 0;
  for (let i = 0; i < COUNTER_FRAMES; i++) {
    await BROWSER_CLOCK.nextFrame();
    if (frameCounters) addFrame(rendererTally, frameCounters());
  }
  return perFrame(frameCounters ? rendererTally : tally, COUNTER_FRAMES);
}

void reportReview(async () => {
  const query = new URLSearchParams(location.search);
  const shot = shotFor(query.get(SHOT_PARAM));
  await import(/* @vite-ignore */ ENTRY_MODULES[shot.entry]);
  for (const step of shot.steps) await play(step);
  const page = window as SessionWindow;
  const statsBefore = page.ballotRenderStats?.() ?? null;
  const rate = query.get(MODE_PARAM) === FPS_MODE ? await measureFrames(() => undefined, REVIEW_MEASURE, BROWSER_CLOCK) : {};
  const counters = await sampleCounters();
  const stats = page.ballotRenderStats?.() ?? null;
  for (const step of shot.finish) await play(step);
  const backend = page.ballotBackend ?? null;
  const look = page.ballotLook ?? null;
  return { ...rate, counters, backend, look, statsBefore, stats };
}, document.body);
