/**
 * Tests for the colour-vision check and the team palette's distinctness under it.
 * Every pair of team colours stays at least DISTINCT_DELTA_E apart for typical vision, protanopia, deuteranopia and
 * tritanopia; the old green, which deuteranopia confused with red, is shown to fail the same check.
 * Basic sanity checks pin the CIELAB conversion itself (white, black and greys).
 */
import { describe, expect, it } from 'vitest';
import { COLOUR_VISIONS, ColourVision, colourDistance, DISTINCT_DELTA_E, minPaletteDistance, simulatedLab } from './colourVision';
import { TEAM_PALETTE } from './teamMarkers';

const WHITE = 0xffffff;
const BLACK = 0x000000;
const OLD_RED = 0xff4a4a;
const OLD_GREEN = 0x3ac86a;
const LAB_TOLERANCE = 0.5;

describe('simulatedLab', () => {
  it('maps white and black to the ends of the lightness scale', () => {
    const [lw] = simulatedLab(WHITE, ColourVision.Typical);
    const [lb] = simulatedLab(BLACK, ColourVision.Typical);
    expect(lw).toBeCloseTo(100, 0);
    expect(lb).toBeCloseTo(0, 5);
  });

  it('leaves greys grey for every vision', () => {
    for (const vision of COLOUR_VISIONS) {
      const [, a, b] = simulatedLab(0x808080, vision);
      expect(Math.abs(a)).toBeLessThan(LAB_TOLERANCE * 4);
      expect(Math.abs(b)).toBeLessThan(LAB_TOLERANCE * 4);
    }
  });
});

describe('colourDistance', () => {
  it('is zero for the same colour and symmetric', () => {
    expect(colourDistance(OLD_RED, OLD_RED, ColourVision.Deuteranopia)).toBe(0);
    expect(colourDistance(OLD_RED, OLD_GREEN, ColourVision.Protanopia)).toBeCloseTo(colourDistance(OLD_GREEN, OLD_RED, ColourVision.Protanopia), 10);
  });

  it('catches red and green collapsing under deuteranopia', () => {
    expect(colourDistance(OLD_RED, OLD_GREEN, ColourVision.Typical)).toBeGreaterThan(DISTINCT_DELTA_E * 2);
    expect(colourDistance(OLD_RED, OLD_GREEN, ColourVision.Deuteranopia)).toBeLessThan(DISTINCT_DELTA_E);
  });
});

describe('team palette', () => {
  it.each(COLOUR_VISIONS)('keeps every pair of team colours distinct with %s vision', (vision) => {
    expect(minPaletteDistance(TEAM_PALETTE, vision)).toBeGreaterThanOrEqual(DISTINCT_DELTA_E);
  });

  it('treats a single colour as trivially distinct', () => {
    expect(minPaletteDistance([OLD_RED], ColourVision.Typical)).toBe(Number.POSITIVE_INFINITY);
  });
});
