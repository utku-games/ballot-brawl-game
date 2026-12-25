/**
 * The six fixed review cameras of docs/art-direction.md as data: which page each one boots and the steps that reach its frame.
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
  | { readonly kind: StepKind.Hit; readonly punches: number; readonly strike: Strike };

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
  /** 2.6 s: the intro ends at 2.2 s and its FIGHT! callout is at full size a quarter second later. */
  'chamber-intro': fight(['The Chamber'], 2600, 0, Strike.Punch),
  'trading-exchange': fight(['The Trading Floor'], 3500, 10, Strike.Punch),
  'rooftop-team': fight(['2v2', 'The Rooftop'], 4000, 3, Strike.Punch),
  'polling-station': fight(['The Polling Station'], 3500, 10, Strike.Punch),
  /** The only camera that lands a kick, so the kick's stretch, star and dust are reviewed too. */
  'kick-hit': fight(['The Chamber'], 3500, 10, Strike.Kick),
  'lineup-legends': { entry: ShotEntry.Lineup, steps: [wait(LOAD_MS)], finish: [] },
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
    else if (step.kind !== StepKind.Click) total += step.punches * PUNCH_GAP_MS;
  }
  return total;
}
