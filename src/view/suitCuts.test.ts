/**
 * Tests for the suit cut pieces and the distinct dress of the suited politicians.
 * Every cut must give valid parts on every build, only tailored outfits take a cut, and each cut other than the
 * classic must add something of its own.
 * No two suited politicians may share both their cut and a near-identical suit colour, so a duel never shows twins.
 */
import { describe, expect, it } from 'vitest';
import { Build, Outfit, SuitCut } from '../roster/lookTypes';
import { fightersIn } from '../roster/roster';
import { Category } from '../roster/rosterTypes';
import { bodyDims } from './buildShapes';
import { Anchor, type PartSpec } from './partSpec';
import { CUT_OUTFITS, suitCutDress } from './suitCuts';

const AVG = bodyDims(Build.Average);
/** Two suit colours closer than this (summed channel difference, 0..765) count as the same colour. */
const SAME_COLOR = 60;

function expectValid(parts: readonly PartSpec[]): void {
  for (const p of parts) {
    expect(Object.values(Anchor)).toContain(p.anchor);
    for (const s of p.size) expect(s).toBeGreaterThan(0);
    for (const v of [...p.position, ...p.rotation]) expect(Number.isFinite(v)).toBe(true);
  }
}

function colorGap(a: number, b: number): number {
  return [16, 8, 0].reduce((sum, shift) => sum + Math.abs(((a >> shift) & 0xff) - ((b >> shift) & 0xff)), 0);
}

describe('suitCutDress', () => {
  it('gives every cut valid parts on every build and tailored outfit', () => {
    for (const b of Object.values(Build)) for (const o of CUT_OUTFITS) for (const c of Object.values(SuitCut)) {
      expectValid(suitCutDress(o, c, bodyDims(b)).parts);
    }
  });

  it('leaves untailored outfits alone', () => {
    for (const o of [Outfit.Gown, Outfit.Robe, Outfit.Jersey, Outfit.Parka]) {
      for (const c of Object.values(SuitCut)) expect(suitCutDress(o, c, AVG)).toEqual({ parts: [], shirt: null, sleeves: null });
    }
  });

  it('adds pieces or paint for every cut but the classic', () => {
    expect(suitCutDress(Outfit.Suit, SuitCut.Classic, AVG).parts).toHaveLength(0);
    for (const c of Object.values(SuitCut).filter((cut) => cut !== SuitCut.Classic)) {
      const dress = suitCutDress(Outfit.Suit, c, AVG);
      expect(dress.parts.length + (dress.shirt === null ? 0 : 1), c).toBeGreaterThan(0);
    }
  });

  it('takes the jacket off for shirtsleeves and opens the collar without a tie colour', () => {
    expect(suitCutDress(Outfit.Suit, SuitCut.Shirtsleeves, AVG).sleeves).not.toBeNull();
    expect(suitCutDress(Outfit.Suit, SuitCut.OpenCollar, AVG).shirt).not.toBeNull();
  });

  it('keeps every piece on the torso front within the torso', () => {
    for (const c of Object.values(SuitCut)) for (const p of suitCutDress(Outfit.Suit, c, AVG).parts) {
      expect(Math.abs(p.position[0]), c).toBeLessThan(AVG.torsoWidth / 2);
      expect(p.position[1], c).toBeLessThanOrEqual(AVG.torsoHeight);
    }
  });
});

describe('suited politicians', () => {
  const suited = fightersIn(Category.Politicians).filter((f) => CUT_OUTFITS.has(f.look.outfit));

  it('never pairs two fighters with the same cut and a near-identical suit colour', () => {
    for (const [i, a] of suited.entries()) for (const b of suited.slice(i + 1)) {
      const twins = a.look.cut === b.look.cut && a.look.outfit === b.look.outfit && colorGap(a.look.suitColor, b.look.suitColor) < SAME_COLOR;
      expect(twins, `${a.id} and ${b.id}`).toBe(false);
    }
  });

  it('uses at least seven different cuts', () => {
    expect(new Set(suited.map((f) => f.look.cut)).size).toBeGreaterThanOrEqual(7);
  });
});
