/**
 * Tests for the review camera table: every camera in scripts/review/review.json has steps, and the steps are as documented.
 * It also checks the lookup error for unknown ids and the step timing arithmetic.
 * Pure data checks with no browser.
 */
import { describe, expect, it } from 'vitest';
import plan from './review.json' with { type: 'json' };
import { FIGHT_BANNER, HIT_FRAME_PUNCHES, INTRO_TIMEOUT_MS, LOAD_MS, PUNCH_GAP_MS, REVIEW_SHOTS, ShotEntry, StepKind, Strike, UnknownShotError, shotFor, stepsDuration } from './reviewShots.ts';

const FPS_SUFFIX = '-fps';

describe('review shots', () => {
  it('has a camera for every shot of the plan, and every camera is in the plan', () => {
    const fromPlan = Object.values(plan.shots).map((query) => new URLSearchParams(query).get('shot'));
    expect(new Set(fromPlan)).toEqual(new Set(Object.keys(REVIEW_SHOTS)));
  });

  it('pairs every still with a frame-rate run of the same camera', () => {
    for (const id of Object.keys(REVIEW_SHOTS)) {
      const still = new URLSearchParams(plan.shots[id as keyof typeof plan.shots]);
      const fps = new URLSearchParams(plan.shots[`${id}${FPS_SUFFIX}` as keyof typeof plan.shots]);
      fps.delete('mode');
      expect(fps.toString()).toBe(still.toString());
    }
  });

  it('starts fights from the game and the lineup from the lineup scene', () => {
    expect(shotFor('rooftop-team').entry).toBe(ShotEntry.Game);
    expect(shotFor('lineup-legends').entry).toBe(ShotEntry.Lineup);
    expect(shotFor('lineup-politicians').entry).toBe(ShotEntry.Lineup);
  });

  it('picks 2v2 before the stage in the team fight and ends with three punches', () => {
    const steps = shotFor('rooftop-team').steps;
    const clicks = steps.filter((s) => s.kind === StepKind.Click).map((s) => (s.kind === StepKind.Click ? s.label : ''));
    expect(clicks).toEqual(['2v2', 'The Rooftop', 'START BRAWL']);
    expect(steps.at(-1)).toEqual({ kind: StepKind.Pressure, punches: 3 });
  });

  it('times the steps as waits plus punch gaps', () => {
    expect(stepsDuration(shotFor('chamber-intro').steps)).toBe(LOAD_MS + INTRO_TIMEOUT_MS + 400);
    expect(stepsDuration(shotFor('trading-exchange').steps)).toBe(LOAD_MS + 3500 + 10 * PUNCH_GAP_MS);
  });

  it('ends fights with pressure on a hit step, so the picture lands on a hit frame', () => {
    expect(shotFor('trading-exchange').finish).toEqual([{ kind: StepKind.Hit, punches: HIT_FRAME_PUNCHES, strike: Strike.Punch }]);
    expect(stepsDuration(shotFor('trading-exchange').finish)).toBe(HIT_FRAME_PUNCHES * PUNCH_GAP_MS);
    expect(shotFor('chamber-intro').finish).toEqual([]);
    expect(shotFor('lineup-legends').finish).toEqual([]);
  });

  it('refuses missing and unknown ids', () => {
    expect(() => shotFor(null)).toThrow(UnknownShotError);
    expect(() => shotFor('nowhere')).toThrow(/known: chamber-intro/);
  });

  it('starts the chamber intro picture from the FIGHT! banner, not a fixed time', () => {
    expect(shotFor('chamber-intro').steps).toContainEqual({ kind: StepKind.UntilText, text: FIGHT_BANNER, timeoutMs: INTRO_TIMEOUT_MS });
  });

  it('lands a kick, not a punch, on the kick-hit camera', () => {
    expect(shotFor('kick-hit').finish).toEqual([{ kind: StepKind.Hit, punches: HIT_FRAME_PUNCHES, strike: Strike.Kick }]);
  });
});
