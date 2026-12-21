/**
 * Tests the head-card spread: stacked heads open up, distant heads stay put, nudges stay capped.
 * Two heads at the same spot split left and right in a stable order.
 * Pure arithmetic, no Three.js.
 */
import { describe, expect, it } from 'vitest';
import { CARD_GAP, MAX_NUDGE, spreadCards } from './cardSpread';

describe('spreadCards', () => {
  it('leaves heads that are already apart alone', () => {
    expect(spreadCards([-2, 0, 2])).toEqual([0, 0, 0]);
  });

  it('opens two close heads to the card gap', () => {
    const [a, b] = spreadCards([0, 0.4]);
    expect(0.4 + b - a).toBeCloseTo(CARD_GAP, 6);
    expect(a).toBeLessThan(0);
    expect(b).toBeGreaterThan(0);
  });

  it('splits heads at the same spot in slot order and caps the nudge', () => {
    const [a, b] = spreadCards([1, 1]);
    expect(a).toBe(-MAX_NUDGE);
    expect(b).toBe(MAX_NUDGE);
  });

  it('handles no heads', () => {
    expect(spreadCards([])).toEqual([]);
  });
});
