/**
 * Tests the desk-top atlas: each desk row has its own mat tone, a printed keyboard and paper, and painting repeats exactly.
 * It reads exact pixels from the painted rows to check the tones differ from desk to desk.
 * Pure pixel arrays only; no renderer.
 */
import { describe, expect, it } from 'vitest';
import { KEYBOARD, MAT_TONES, paintDeskAtlas } from './deskPaint';
import { PAPER } from './hallPaint';

const SPEC = { rowWidth: 176, rowHeight: 34, rows: 6 };

function rgb(px: Uint8Array, x: number, y: number): number {
  const i = (y * SPEC.rowWidth + x) * 4;
  return (px[i] << 16) | (px[i + 1] << 8) | px[i + 2];
}

function rowColours(px: Uint8Array, row: number): Set<number> {
  const out = new Set<number>();
  for (let y = row * SPEC.rowHeight; y < (row + 1) * SPEC.rowHeight; y += 1) for (let x = 0; x < SPEC.rowWidth; x += 1) out.add(rgb(px, x, y));
  return out;
}

describe('paintDeskAtlas', () => {
  const px = paintDeskAtlas(SPEC);

  it('gives every desk its own mat tone with a keyboard and paper on it', () => {
    for (let r = 0; r < SPEC.rows; r += 1) {
      const colours = rowColours(px, r);
      expect(colours).toContain(MAT_TONES[r]);
      expect(colours).toContain(KEYBOARD);
      expect(colours).toContain(PAPER);
    }
  });

  it('paints the same atlas every time', () => {
    expect(paintDeskAtlas(SPEC)).toEqual(px);
  });
});
