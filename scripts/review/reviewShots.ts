/**
 * The nine fixed review cameras of docs/art-direction.md as data: which page each one boots and the steps that reach its frame.
 * A step waits, clicks a menu button by its label, or walks toward the rival while punching; every value is fixed so runs repeat.
 * Finishing steps run after the draw counters are taken, right before the picture: a hit step punches (or kicks) until
 * the rival's health bar drops and stops on that frame, so the picture shows the hit's sparks.
 * Pure data and lookups with no DOM access; scripts/review/reviewPage.ts plays the steps in the browser.
 */

/** Which program the review page boots: the full game or the development lineup scene. */
export enum ShotEntry {
  Game = 'game',
  Lineup = 'lineup',
}

export enum StepKind {
  Wait = 'wait',
  Click = 'click',
  Pressure = 'pressure',
  /** Strikes until one lands (the rival team's health bar changes), then stops at once; at most `punches` tries. */
  Hit = 'hit',
  /** Waits until a HUD banner shows `text` (at most `timeoutMs`), so a shot starts from a fight moment, not a wall-clock guess. */
  UntilText = 'until-text',
  /** Taps one key once (taunt, special or a skip). */
  Press = 'press',
  /** Walks in punching until a HUD banner shows `text`, at most `punches` punches, so play stops when the fight ends. */
  PressureUntil = 'pressure-until',
}

/** Which attack a hit step throws. */
export enum Strike {
  Punch = 'punch',
  Kick = 'kick',
}

/** One scripted action; `Click` matches the button label exactly unless `partial` is set. */
export type ShotStep =
  | { readonly kind: StepKind.Wait; readonly ms: number }
  | { readonly kind: StepKind.Click; readonly label: string; readonly partial: boolean }
  | { readonly kind: StepKind.Pressure; readonly punches: number }
  | { readonly kind: StepKind.Hit; readonly punches: number; readonly strike: Strike }
  | { readonly kind: StepKind.UntilText; readonly text: string; readonly timeoutMs: number }
  | { readonly kind: StepKind.Press; readonly code: string }
  | { readonly kind: StepKind.PressureUntil; readonly text: string; readonly punches: number };

export interface ReviewShot {
  readonly entry: ShotEntry;
  readonly steps: readonly ShotStep[];
  /** Played after the counters are sampled, just before the picture: a short burst of punches lands a hit on camera. */
  readonly finish: readonly ShotStep[];
}

/** Time for the game (or lineup) to load before the first click, in milliseconds. */
export const LOAD_MS = 2500;
/** Gap between two punches while pressuring the rival, in milliseconds. */
export const PUNCH_GAP_MS = 150;
/** Label of the button that starts a fight; it carries an icon, so it matches by containment. */
export const START_BUTTON = 'START BRAWL';

const wait = (ms: number): ShotStep => ({ kind: StepKind.Wait, ms });
const click = (label: string): ShotStep => ({ kind: StepKind.Click, label, partial: false });
const start: ShotStep = { kind: StepKind.Click, label: START_BUTTON, partial: true };
const pressure = (punches: number): ShotStep => ({ kind: StepKind.Pressure, punches });
const until = (text: string, timeoutMs: number): ShotStep => ({ kind: StepKind.UntilText, text, timeoutMs });
const tap = (code: string): ShotStep => ({ kind: StepKind.Press, code });

/** Banner texts the shots wait for: the intro hands over to the fight, and a knockout ends it. */
export const READY_BANNER = 'READY?';
export const FIGHT_BANNER = 'FIGHT!';
/** The HUD cue that the player's meter is full, so the special button fires the super. */
export const FINISHER_READY = 'FINISHER READY';
export const KO_BANNER = 'K.O.!';
/** Longest wait for the intro to end, in milliseconds. */
export const INTRO_TIMEOUT_MS = 6000;
/** The knockout pause before the replay starts (matchSession.ts KO_PAUSE_SECONDS), plus a little, so the skip lands in the replay. */
const KO_PAUSE_MS = 1100;
/** Keys: taunt (fills the meter), special (fires the super once the meter is full) and punch (skips the knockout replay). */
export const TAUNT_KEY = 'KeyH';
export const SPECIAL_KEY = 'KeyI';
export const SKIP_KEY = 'KeyJ';
/** The intro's first close-up is held at this time after the fight is started. */
const INTRO_CLOSEUP_MS = 400;
/** After the FIGHT! banner: the callout at full size, a quarter second into the fight. */
const AFTER_FIGHT_MS = 400;
/** Taunts the super shot plays to fill the meter (30 each, one may be cut short by a hit), each given time to finish (54 ticks). */
const SUPER_TAUNTS = 5;
/** Longest wait for the meter to show full after the taunts. */
const READY_TIMEOUT_MS = 6000;
const TAUNT_GAP_MS = 1000;
/** The super shot's picture, this long after the super starts: the push-in and tilt at full strength. */
const SUPER_HOLD_MS = 300;
/** The victory shot: most punches thrown to win, and the hold after the replay is skipped, into the winners' orbit. */
const VICTORY_PUNCHES = 400;
const VICTORY_HOLD_MS = 1400;

/** Most punches the hit step throws before giving up; the picture is then taken on whatever frame it reached. */
export const HIT_FRAME_PUNCHES = 12;

/** A fight from a duel link: load, pick the setup buttons, start, settle for `settleMs`, then optional punches and a final `strike`. */
function fight(setup: readonly string[], settleMs: number, punches: number, strike: Strike): ReviewShot {
  const steps = [wait(LOAD_MS), ...setup.map(click), start, wait(settleMs)];
  if (punches === 0) return { entry: ShotEntry.Game, steps, finish: [] };
  return { entry: ShotEntry.Game, steps: [...steps, pressure(punches)], finish: [{ kind: StepKind.Hit, punches: HIT_FRAME_PUNCHES, strike }] };
}

/** The cameras by id; the duel link and lineup query sit in scripts/review/review.json next to each id. */
export const REVIEW_SHOTS: Readonly<Record<string, ReviewShot>> = {
  /** The intro ends on the FIGHT! banner; waiting for it, not a fixed time, keeps the frame the same on every run. */
  'chamber-intro': { entry: ShotEntry.Game, steps: [wait(LOAD_MS), click('The Chamber'), start, until(FIGHT_BANNER, INTRO_TIMEOUT_MS), wait(AFTER_FIGHT_MS)], finish: [] },
  /** The intro's close-up on the first fighter. */
  'intro-closeup': fight(['The Chamber'], INTRO_CLOSEUP_MS, 0, Strike.Punch),
  /** Taunts fill the meter, then the special button fires the super: its push-in, tilt and screen-edge flash. */
  'super-camera': {
    entry: ShotEntry.Game,
    steps: [
      wait(LOAD_MS), click('The Chamber'), start, until(FIGHT_BANNER, INTRO_TIMEOUT_MS),
      ...Array.from({ length: SUPER_TAUNTS }, () => [tap(TAUNT_KEY), wait(TAUNT_GAP_MS)]).flat(),
      until(FINISHER_READY, READY_TIMEOUT_MS), tap(SPECIAL_KEY), wait(SUPER_HOLD_MS),
    ],
    finish: [],
  },
  /** A knockout under pressure, the replay skipped, and the winner's orbit. */
  victory: {
    entry: ShotEntry.Game,
    steps: [
      wait(LOAD_MS), click('The Trading Floor'), start, until(FIGHT_BANNER, INTRO_TIMEOUT_MS),
      { kind: StepKind.PressureUntil, text: KO_BANNER, punches: VICTORY_PUNCHES }, wait(KO_PAUSE_MS), tap(SKIP_KEY), wait(VICTORY_HOLD_MS),
    ],
    finish: [],
  },
  'trading-exchange': fight(['The Trading Floor'], 3500, 10, Strike.Punch),
  'rooftop-team': fight(['2v2', 'The Rooftop'], 4000, 3, Strike.Punch),
  'polling-station': fight(['The Polling Station'], 3500, 10, Strike.Punch),
  /** The only camera that lands a kick, so the kick's stretch, star and dust are reviewed too. */
  'kick-hit': fight(['The Chamber'], 3500, 10, Strike.Kick),
  'lineup-legends': { entry: ShotEntry.Lineup, steps: [wait(LOAD_MS)], finish: [] },
  /** The first six Politicians side by side, so suits of the same colour family are judged together. */
  'lineup-politicians': { entry: ShotEntry.Lineup, steps: [wait(LOAD_MS)], finish: [] },
};

export class UnknownShotError extends Error {
  constructor(readonly shot: string | null) {
    super(`unknown review shot ${shot ?? '(none)'}; known: ${Object.keys(REVIEW_SHOTS).join(', ')}`);
    this.name = 'UnknownShotError';
  }
}

/** The camera named by `id`; throws UnknownShotError for a missing or unknown id. */
export function shotFor(id: string | null): ReviewShot {
  const shot = id === null ? undefined : REVIEW_SHOTS[id];
  if (!shot) throw new UnknownShotError(id);
  return shot;
}

/** How long the steps take by the clock at most (waits plus punch gaps), in milliseconds; a hit step may end early. */
export function stepsDuration(steps: readonly ShotStep[]): number {
  let total = 0;
  for (const step of steps) {
    if (step.kind === StepKind.Wait) total += step.ms;
    else if (step.kind === StepKind.UntilText) total += step.timeoutMs;
    else if (step.kind !== StepKind.Click && step.kind !== StepKind.Press) total += step.punches * PUNCH_GAP_MS;
  }
  return total;
}
