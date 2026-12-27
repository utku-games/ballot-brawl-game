/**
 * Tests the booth painters on exact pixels: curtains show three fold tones and a dark hem, and signs print VOTE.
 * It checks the fold tone helper's bands, that the hem is darker than the cloth, and that painting is repeatable.
 * Pure pixel arrays only; no renderer.
 */
import { describe, expect, it } from 'vitest';
import { DARK_SHADE, LIT_SHADE, SIGN_PAPER, foldShade, paintCurtain, paintVoteSign } from './boothPaint';
import { shade } from './hallPaint';

const CURTAIN = { width: 64, height: 64, color: 0xd8303a, folds: 5 };
const SIGN = { width: 104, height: 28, ink: 0x2f6fd0, frame: 0x2a2030 };

function rgb(px: Uint8Array, width: number, x: number, y: number): number {
  const i = (y * width + x) * 4;
  return (px[i] << 16) | (px[i + 1] << 8) | px[i + 2];
}

describe('paintCurtain', () => {
  it('bands each fold into lit, mid and shade', () => {
    const tones = new Set(Array.from({ length: 64 }, (_, x) => foldShade(x, 64, 5)));
    expect(tones).toEqual(new Set([LIT_SHADE, 0, DARK_SHADE]));
  });

  it('paints three cloth tones in the middle and a darker hem, the same every time', () => {
    const px = paintCurtain(CURTAIN);
    const middle = new Set(Array.from({ length: 64 }, (_, x) => rgb(px, 64, x, 32)));
    expect(middle.size).toBe(3);
    expect(rgb(px, 64, 1, 63)).toBe(shade(CURTAIN.color, -0.5));
    expect(paintCurtain(CURTAIN)).toEqual(px);
  });
});

describe('paintVoteSign', () => {
  it('frames paper and prints ink in the middle', () => {
    const px = paintVoteSign(SIGN);
    expect(rgb(px, SIGN.width, 0, 0)).toBe(SIGN.frame);
    expect(rgb(px, SIGN.width, 3, 3)).toBe(SIGN_PAPER);
    let ink = 0;
    for (let x = 0; x < SIGN.width; x += 1) for (let y = 0; y < SIGN.height; y += 1) if (rgb(px, SIGN.width, x, y) === SIGN.ink) ink += 1;
    expect(ink).toBeGreaterThan(100);
  });
});
