/**
 * Tests for the gallery painting painter, reading pixels straight from the returned RGBA bytes.
 * Pictures are opaque, the sky above is lighter than the hills below and the corners are darker than the centre.
 * Different seeds hang different pictures and one seed always paints the same one.
 */
import { describe, expect, it } from 'vitest';
import { PAINTING_H, PAINTING_W, paintPainting } from './galleryPaint';

function lum(px: Uint8Array, x: number, y: number): number {
  const i = (y * PAINTING_W + x) * 4;
  return px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11;
}

describe('paintPainting', () => {
  it('is opaque everywhere', () => {
    const px = paintPainting(4);
    for (let i = 3; i < px.length; i += 4) expect(px[i]).toBe(255);
  });

  it('has a lighter sky than foreground hills and darker corners', () => {
    const px = paintPainting(4);
    expect(lum(px, PAINTING_W / 2, 10)).toBeGreaterThan(lum(px, PAINTING_W / 2, PAINTING_H - 4));
    expect(lum(px, 1, PAINTING_H - 1)).toBeLessThan(lum(px, PAINTING_W / 2, PAINTING_H - 4) + 1);
  });

  it('paints different seeds differently and one seed the same', () => {
    expect(paintPainting(1)).toEqual(paintPainting(1));
    expect(paintPainting(1)).not.toEqual(paintPainting(2));
  });
});
